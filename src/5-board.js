/* ---------- board ---------- */
function raceTrack(G) {
  const n = G.holes.length;
  if (!n || !G.teams.length) return "";
  // v638: with more than eight teams the race grew taller than the screen and pushed the standings far down.
  // Then it shows the five furthest ahead and your own team; the rest open in place.
  const all = G.teams.filter(t => t.players.length), myT = myTeamId(G.gid), many = all.length > 8, open = view.raceAll === G.gid;
  const ahead = many ? [...all].sort((a, b) => (b.done - a.done) || (b.hole - a.hole) || ((a.holeAt || 0) - (b.holeAt || 0))) : all;
  const shown = many && !open ? ahead.filter((t, k) => k < 5 || t.id === myT) : ahead;
  return `<div class="lbl-row"><strong>Løpet</strong><span>${many && !open ? "De fem fremste" + (shown.length > 5 ? " og dere" : "") : "Hvor lagene er nå"}</span></div>
  <section class="sheet race">${shown.map((t, k) => {
    const gap = many && !open && k === 5 ? ahead.indexOf(t) - 5 : 0; // how many teams sit between the five and yours
    const p = t.done ? 1 : Math.min(t.hole, n - 1) / n, me = t.id === myTeamId(G.gid);
    return `${gap ? `<p class="racegap small muted">${gap === 1 ? "Ett lag" : gap + " lag"} mellom</p>` : ""}<div class="lane${me ? " me" : ""}" style="--nc:${tint(t.k)}">
      <div class="lname"><strong>${esc(t.name)}</strong>${me ? "<em>dere</em>" : ""}<span class="lhole">${t.done ? "I mål 🏁" : `<b class="lhn">Hull ${Math.min(t.hole, n - 1) + 1}</b> <small>· ${esc(G.holes[Math.min(t.hole, n - 1)].name)}</small>`}</span></div>
      <div class="track">${G.holes.map((_, k) => `<i style="left:calc(${k / n} * (100% - 40px) + 20px)" class="${k < t.hole || t.done ? "past" : ""}"></i>`).join("")}
        <span class="goal" aria-hidden="true">${JUL ? "🎄" : "⛳"}</span>
        <span class="runner ${t.done ? "fin" : ""}" data-rk="${esc(t.id)}" style="left:calc(${p} * (100% - 40px))">${esc(t.emoji)}</span></div>
    </div>`; }).join("")}${many ? `<button class="ghost tiny feedmore" id="racemore" aria-expanded="${open}">${open ? "Vis bare de fremste" : `Vis alle ${all.length} lagene`}</button>` : ""}</section>`;
}
function feedBlock(G, max = 8) {
  if (!G.feed.length) return G.status === "live" && !standings(G).finished && !G.teams.filter(t => t.players.length).every(t => t.done) ? `<div class="lbl-row"><strong>Klubbavisa</strong><span class="chip livechip"><span class="lvon">Live</span><span class="lvoff">Uten nett</span></span></div>
  <section class="sheet feed paper"><div class="masthead"><span>Partee Tidende</span><i>${JUL ? "Juleutgave" : "Første utgave"}</i></div><p class="fempty">Ingen nyheter ennå. Første birdie havner på forsiden.</p></section>` : "";
  // v482: the front page goes to real news (a birdie, a photo, a team in), not to a shout between teams; the shouts follow below.
  const all = view.feedAll === G.gid, pool = G.feed.slice(0, all ? 200 : max), li = pool.findIndex(f => f.kind !== "cheer");
  const [lead, ...rest] = li > 0 && li < 6 ? [pool[li], ...pool.slice(0, li), ...pool.slice(li + 1)] : pool;
  // Photo news carries the photo: the team picture opens big, an album shot opens in the album.
  const thumb = f => { if (f.emo !== "📸" || !f.team) return ""; const t = G.byId[f.team]; if (!t) return "";
    if (/lagbilde/i.test(f.text)) return t.photo ? `<span class="fthumb" data-tpic="${esc(t.id)}" role="button" tabindex="0" aria-label="Se lagbildet til ${esc(t.name)}"><img src="${t.photo}" alt="" loading="lazy" decoding="async"></span>` : "";
    let k = -1, d = 9e9; (G.album || []).forEach((a, j) => { const dd = Math.abs((a.at || 0) - f.at); if (a.tm.id === t.id && dd < d) { d = dd; k = j; } });
    return k >= 0 && d < 120000 ? `<button class="fthumb" data-pic="${k}" aria-label="Se bildet"><img src="${G.album[k].img}" alt="" loading="lazy" decoding="async"></button>` : ""; };
  // Team photo news stands out in gold, and says what it is for while the vote is open.
  const picAw = (G.meta.awards || []).find(a => /bilde/i.test(a.title)), isPic = f => f.emo === "📸" && /lagbilde/i.test(f.text);
  const picTag = f => isPic(f) && picAw && G.mode === "teams" && G.status !== "done" ? `<small class="fpictag">Med i kåringen · −${+picAw.bonus || 0} slag</small>` : "";
  // v538: a shout between teams reads as a shout: the team's name, then what they called out in a speech bubble.
  const shout = f => f.kind === "cheer" && /^(.{1,40}?): (.+)$/.exec(f.text || "");
  // v575: a team named at the start of a story is a button: it opens the team, the same sheet as on Lagene. A shout keeps its plain name, so it is still read as «X roper: …».
  const byName = G.mode === "teams" ? [...G.teams].filter(t => t.name && t.players.length).sort((a, b) => b.name.length - a.name.length) : [];
  const lead2 = (text, f) => { const t = (f && G.byId[f.team] && text.startsWith(G.byId[f.team].name) ? G.byId[f.team] : null) || byName.find(t => text.startsWith(t.name) && !/[\p{L}\p{N}]/u.test(text.charAt(t.name.length))); return t ? `<button class="fteam" data-fteam="${esc(t.id)}">${esc(t.name)}</button>${esc(text.slice(t.name.length))}` : esc(text); };
  const txt = f => { const m = shout(f); return m ? `<span class="grow"><b class="fwho">${esc(m[1])}</b><span class="sr-only"> roper: </span><q class="fshout">${esc(m[2])}</q></span>` : isPic(f) ? `<span class="grow"><span>${lead2(f.text, f)}</span>${picTag(f)}</span>` : `<span class="grow">${lead2(f.text, f)}</span>`; };
  // A new front-page story drops in like a fresh print; the first one on screen just sits there.
  if (lead.id !== data.leadId) { data.leadAt = data.leadId ? Date.now() : 0; data.leadId = lead.id; }
  // Once every team is in, the paper is an archive: no live badge.
  const over = G.status === "done" || standings(G).finished;
  return `<div class="lbl-row"><strong>Klubbavisa</strong>${over ? `<span>${G.feed.length} saker</span>` : `<span class="chip livechip"><span class="lvon">Live</span><span class="lvoff">Uten nett</span></span>`}</div>
  <section class="sheet feed paper"><div class="masthead" role="heading" aria-level="3"><span>Partee Tidende</span><span class="sr-only">, </span><i>${JUL ? "Juleutgave" : nbDate(G.meta.startedAt || G.meta.createdAt || Date.now(), NB_DAY)}</i></div>
    <div class="fitems" role="list" aria-label="Nyheter, nyeste først"><div role="listitem" class="fitem flead${isPic(lead) ? " fpic" : ""}${shout(lead) ? " fcheer" : ""}${(age => age < 900 ? ` fresh" style="animation-delay:-${age}ms` : "")(Date.now() - (data.leadAt || 0))}"><span class="femo" aria-hidden="true">${esc(lead.emo || "•")}</span>${txt(lead)}${thumb(lead)}<span class="fago">${ago(lead.at)}</span></div>
    ${(sc => rest.map((f, i) => { const a = ago(f.at), rep = a === ago((i ? rest[i - 1] : lead).at), alt = shout(f) && sc++ % 2;
      return `<div role="listitem" class="fitem${isPic(f) ? " fpic" : ""}${shout(f) ? " fcheer" : ""}${alt ? " alt" : ""}"><span class="femo" aria-hidden="true">${esc(f.emo || "•")}</span>${txt(f)}${thumb(f)}<span class="fago${rep ? " rep" : ""}"${rep ? ` aria-hidden="true"` : ""}>${a}</span></div>`; }).join(""))(shout(lead) ? 1 : 0)}</div>
    ${!all && G.feed.length > max ? `<button class="ghost tiny feedmore" id="feedmore">Les alle ${G.feed.length} sakene</button>` : ""}</section>`;
}
// Where each team stood before its latest hole, so the board can show who climbed and who slipped.
function teamTrend(G, teamRows) {
  if (G.mode !== "teams" || G.status !== "live") return {};
  const prev = teamRows.filter(r => r.started).map(r => {
    const last = Math.max(-1, ...r.tm.players.flatMap(p => Object.keys(p.scores).map(Number).filter(i => Number.isFinite(p.scores[i]))));
    const v = r.tm.players.map(p => G.holes.reduce((s, h, i) => i !== last && Number.isFinite(p.scores[i]) ? s + holeTotal(p, i) - h.par : s, 0));
    const played = r.tm.players.some(p => G.holes.some((h, i) => i !== last && Number.isFinite(p.scores[i])));
    return played ? { id: r.tm.id, t: v.reduce((a, b) => a + b, 0) / v.length - r.bonus, now: r.rank } : null;
  }).filter(Boolean);
  const out = {};
  prev.forEach(x => { const was = 1 + prev.filter(y => y.t < x.t - 1e-9).length; if (was !== x.now) out[x.id] = was > x.now ? "up" : "down"; });
  return out;
}
// This phone's team from the round, ready to fill the join card of the rematch.
function lastTeam(G) { const t = G.byId[myTeamId(G.gid)]; return t ? { name: t.name, emo: t.emoji, names: t.players.map(p => p.name).slice(0, 12), pre: true } : undefined; }
// What a round ended on, kept small so a rematch can compare against it.
function resultSnap(G) {
  // A list, not a map: names can hold characters the database refuses in keys.
  const { rows, teamRows } = standings(G);
  const out = G.mode === "teams" ? teamRows.filter(r => r.started || r.bonus).map(r => ({ n: r.tm.name.slice(0, 30), v: Math.round(r.total * 100) / 100 }))
    : rows.filter(r => r.thru).map(r => ({ n: r.p.name.slice(0, 30), v: r.toPar }));
  return out.length ? out.slice(0, 20) : undefined;
}
// On a rematch: who did better than last time.
function vsItems(G) {
  const { rows, teamRows } = standings(G);
  const prev = Object.fromEntries((Array.isArray(G.meta.prev) ? G.meta.prev : Object.values(G.meta.prev || {})).filter(x => x && typeof x.n === "string" && Number.isFinite(+x.v)).map(x => [x.n, +x.v]));
  const now = G.mode === "teams"
    ? teamRows.filter(r => r.started || r.bonus).map(r => [r.tm.emoji + " " + r.tm.name, r.tm.name, r.total])
    : rows.filter(r => r.thru).map(r => [r.p.name, r.p.name, r.toPar]);
  return now.filter(([, k]) => Number.isFinite(prev[k.slice(0, 30)])).map(([label, k, v]) => ({ label, d: v - prev[k.slice(0, 30)], was: prev[k.slice(0, 30)] })).sort((a, b) => a.d - b.d);
}
const vsWord = x => Math.abs(x.d) < 1e-9 ? "Likt" : (x.d < 0 ? "▲ " : "▼ ") + fmtAvg(Math.abs(x.d)).replace(/^[+−-]/, "") + (x.d < 0 ? " bedre" : " verre");
function vsLast(G, teamRows, rows, finished) {
  const items = vsItems(G); if (!items.length) return "";
  return `<section class="vslast"><div class="lbl-row"><strong>Mot forrige runde</strong><span>${finished ? "sluttresultat" : "så langt"}</span></div>
    ${items.map(x => `<div class="vsrow"><span class="grow">${esc(x.label)}</span><span class="muted small">sist ${esc(G.mode === "teams" ? fmtAvg(x.was) : fmtPar(x.was))}</span><b class="${Math.abs(x.d) < 1e-9 ? "same" : x.d < 0 ? "better" : "worse"}">${vsWord(x)}</b></div>`).join("")}</section>`;
}
// The newest rematch someone set up from this round, if any.
function rematchOf(G) { const f = G.feed.filter(x => x.kind === "rematch" && /^[a-z0-9]{4,12}$/.test(x.next || "")).sort((a, b) => (b.at || 0) - (a.at || 0))[0]; return f ? f.next : ""; }
// v542: a team that came in after the start and has no score yet is new, not «ikke startet» like a team that forgot to begin.
const lateTeam = (G, t) => G.status === "live" && !t.started && !t.bonus && G.meta.startedAt && (t.tm.joinedAt || 0) > G.meta.startedAt;
// The first time a team shows up on a board that was already on screen, its row slides in instead of popping up.
function arrived(G, id) {
  const seen = (view.boardSeen ||= {})[G.gid], now = Date.now();
  if (!seen) { view.boardSeen[G.gid] = new Set(G.teams.map(t => t.id)); return false; }
  if (!seen.has(id)) { seen.add(id); (view.arriveAt ||= {})[id] = now; }
  return now - (view.arriveAt?.[id] || 0) < 1600;
}
// v612: a public leaderboard for each route. A route is its bars and pars in order; every team (or player, in a round
// without teams) that played the whole route lands on it when the round ends, with its average against par per player.
// Bonuses from awards and duels stay out, so it is the sips alone that count.
function routeKey(holes) {
  // v630: a bar swapped mid-round (closed, full) keeps the planned name in «was», so the round stays on its route's list
  const t = holes.map(h => String(h.was || h.name || "").trim().toLowerCase() + ":" + (+h.par || 0)).join("|"); let x = 2166136261;
  for (const c of t) { x ^= c.codePointAt(0); x = Math.imul(x, 16777619); }
  return "r" + (x >>> 0).toString(36) + "n" + holes.length;
}
function boardEntries(G) {
  const holes = G.holes, full = p => holes.every((h, i) => Number.isFinite(p.scores?.[i]));
  const named = G.teams.filter(t => t.players.length && (G.mode === "teams" || t.id !== ""));
  const groups = named.length ? named.map(t => ({ id: t.id, name: t.name, emoji: t.emoji || "", ps: t.players })) : G.players.map(p => ({ id: p.id, name: p.name, emoji: "", ps: [p] }));
  return groups.filter(g => g.ps.length && g.ps.every(full)).map(g => ({ id: (G.gid + "-" + g.id).replace(/[^A-Za-z0-9_-]/g, "_").slice(0, 60),
    e: { name: String(g.name).slice(0, 40), emoji: String(g.emoji).slice(0, 8), avg: Math.round(g.ps.reduce((a, p) => a + stats(p, holes).toPar, 0) / g.ps.length * 100) / 100, n: g.ps.length, at: +G.meta.endedAt || Date.now(), gid: G.gid } }));
}
const boardOn = () => typeof backend.boardGet === "function";
function boardLoad(G, force) {
  if (!boardOn() || G.holes.length < 3) return null;
  const k = routeKey(G.holes), c = (data.rboard ||= {})[k];
  if (c && !force && (c.busy || Date.now() - c.at < 60000)) return c;
  const n = data.rboard[k] = { ...(c || { list: null }), busy: true, at: Date.now() };
  backend.boardGet(k).then(l => { n.list = l.filter(e => e && typeof e.name === "string" && Number.isFinite(+e.avg)).sort((a, b) => a.avg - b.avg || a.at - b.at); }).catch(() => { n.list ||= []; n.err = true; })
    .finally(() => { n.busy = false; n.at = Date.now(); if (view.name === "game" && data.G?.gid === G.gid && (view.tab === "board" || view.tab === "route" || G.status === "lobby")) rerender(); });
  return n;
}
function boardPost(G) {
  const key = "pubgolf.rb." + G.gid; if (!boardOn() || G.status !== "done" || G.holes.length < 3 || ls.get(key, false)) return;
  const es = boardEntries(G); ls.set(key, true); if (!es.length) return;
  const k = routeKey(G.holes); track("toppliste", es.length);
  Promise.allSettled(es.map(x => backend.boardAdd(k, x.id, x.e))).then(() => boardLoad(G, true));
}
function routeBoard(G, finished) {
  if (!boardOn() || G.holes.length < 3) return "";
  if (finished && G.status === "done") boardPost(G);
  const c = boardLoad(G); if (!c) return "";
  const list = c.list || [], ours = e => e.gid === G.gid;
  if (!finished) { // during the round: just the record to beat
    const rec = list.find(e => !ours(e)); if (!rec) return "";
    return `<p class="rbrecord"><span aria-hidden="true">🏆</span> ${G.status === "lobby" ? "Rekorden dere skal slå" : "Rekorden på denne ruta"}: <b>${esc(rec.emoji)} ${esc(rec.name)}</b> ${fmtAvg(rec.avg)} mot par</p>`;
  }
  if (!c.list) return `<div class="lbl-row" id="routeboard"><strong>Rutas toppliste</strong><span>Henter …</span></div>`;
  if (!list.length) return "";
  const top = list.slice(0, 10), mine = list.filter(ours), newRec = mine.length && ours(list[0]) && list.length > mine.length;
  const extra = mine.filter(e => !top.includes(e)), place = e => 1 + list.filter(x => x.avg < e.avg - 1e-9).length;
  const row = e => `<div class="rbrow${ours(e) ? " ours" : ""}"><span class="rbpl">${place(e)}</span><span class="rbname"><b>${esc(e.emoji)} ${esc(e.name)}</b><small>${ours(e) && Date.now() - (+e.at || 0) < 16 * 3600e3 ? "I kveld" : nbDate(e.at, NB_DM) + (ours(e) ? " · denne runden" : "")}${e.n > 1 ? ` · ${e.n} spillere` : ""}</small></span><span class="rbavg ${parClass(e.avg)}">${fmtAvg(e.avg)}</span></div>`;
  return `<div class="lbl-row" id="routeboard"><strong>Rutas toppliste</strong><span>${list.length === 1 ? "Første lag på ruta" : `${list.length} lag har spilt ruta`}</span></div>
  <section class="sheet rboard">${newRec ? `<p class="rbnew"><span aria-hidden="true">🏆</span> Ny rekord på ruta!</p>` : ""}${top.map(row).join("")}${extra.length ? `<div class="rbgap" aria-hidden="true">⋯</div>${extra.map(row).join("")}` : ""}
  <p class="small muted rbnote">Snitt mot par per spiller, uten bonus fra kåringer og dueller. Lagnavnene vises for alle som spiller samme rute.</p>${routeShareable(G) ? `<button class="soft rbshare" id="rbshare">Utfordre andre på ruta</button>` : ""}</section>`;
}
function tabBoard(G) {
  const { rows, teamRows, finished } = standings(G), holes = G.holes; let trend = {};
  const scored = teamRows.filter(r => r.started || r.bonus); let pod = [];
  const bestP = rows[0]?.thru && !(rows[1]?.thru && rows[1].toPar === rows[0].toPar) ? rows[0] : null;
  if (finished && !view.cheered && !(Date.now() - (+G.meta.endedAt || +G.meta.createdAt || Date.now()) > 12 * 3600e3)) { view.cheered = true; setTimeout(() => confetti(170), 300); }
  const tie = scored[1] && Math.abs(scored[1].total - scored[0].total) < 1e-9;
  const myT = G.mode === "teams" ? myTeamId(G.gid) : null;
  const cur = G.mode === "ref" && !finished ? holes[G.meta.current || 0] : null;
  const news = G.status === "live" && G.feed[0] && Date.now() - G.feed[0].at < 20 * 60000 ? G.feed[0] : null;
  const nextGid = rematchOf(G);
  const hold = cerHold(G); // v627: everyone is in, but the votes aren't: no winner on show yet
  // Before anyone has moved or scored, every lane on «Løpet» sits on hole 1: one line in the empty card says it better.
  const atStart = G.mode === "teams" && G.status === "live" && !rows.some(r => r.thru) && G.teams.every(t => !t.done && !(t.hole > 0));
  const nxt = nextGid ? `<button class="resume nextround" id="gorematch"><span class="rsdot" aria-hidden="true"></span><span class="rstxt"><small>Revansj er klar</small><strong>Kode ${esc(nextGid.toUpperCase())}</strong></span><span class="rsgo">Bli med <span aria-hidden="true">→</span></span></button>` : "";
  if (news && news.id !== data.newsId) { data.newsAt = data.newsId ? Date.now() : 0; data.newsId = news.id; } // the first one on screen comes in with the page
  return `${nxt}${news ? `<p class="newsline ${Date.now() - (data.newsAt || 0) < 500 ? "newnews" : ""}"><span class="nl">Siste nytt</span><span class="femo" aria-hidden="true">${esc(news.emo || "•")}</span><span class="grow">${esc(news.text)}</span><span class="fago">${ago(news.at)}</span></p>` : ""}
  ${hold ? voteGate(G) : ""}
  ${finished && !hold && !scored.length && rows[0]?.thru ? `<section class="winner">${MASCOT}<span class="tag">${G.meta.jul && !(rows[1]?.thru && rows[1].toPar === rows[0].toPar) ? "Kveldens julemester" : "Ferdig spilt"}</span><h1>${rows[1]?.thru && rows[1].toPar === rows[0].toPar ? "Uavgjort!" : esc(rows[0].p.name) + " vant!"}</h1>${rows[1]?.thru && rows[1].toPar === rows[0].toPar ? `<p class="wnames">${esc(listNames(rows.filter(r => r.thru && r.toPar === rows[0].toPar).map(r => r.p.name)))} deler seieren</p>` : ""}
    <p><span>${rows[0].toPar === 0 ? "Akkurat på par" : fmtPar(rows[0].toPar) + " mot par"}</span><span>${rows[0].strokes} slurker på ${holes.length} hull</span></p></section>` : ""}
  ${finished && hold ? "" : finished && scored.length ? `<section class="winner">${MASCOT}<span class="tag">${G.meta.jul && !tie ? "Kveldens julemester" : "Ferdig spilt"}</span><h1>${tie ? "Uavgjort!" : `${esc(scored[0].tm.emoji)} ${esc(scored[0].tm.name)} vant!`}</h1>${tie ? `<p class="wnames">${esc(listNames(scored.filter(r => r.rank === 1).map(r => r.tm.name)))} deler seieren</p>` : ""}
    <p><span>${fmtAvg(scored[0].total) === "E" ? "Akkurat på par" : fmtAvg(scored[0].total) + " mot par"}</span>${bestP ? `<span>Kveldens golfer: ${esc(bestP.p.name)} (${fmtPar(bestP.toPar)})</span>` : ""}</p></section>${picHero(G)}`
    : finished && rows[0]?.thru ? "" : scored.length && !tie ? `<section class="hero"><h1${scored[0].tm.name.length > 16 ? ' class="longname"' : ""}>${esc(scored[0].tm.emoji)} ${esc(scored[0].tm.name)} <span class="hl">leder!</span></h1>${goalLine(G)}</section>` : `<section class="hero"><h1>Hvem <span class="hl">leder?</span></h1></section>`}
  ${finished && !hold && rows.some(r => r.thru) ? `<button class="storybtn" id="storyopen"><span class="sbplay" aria-hidden="true">▶</span><span class="grow"><b>Se kveldens historie</b><small>Barene, bildene og vinneren, kort for kort</small></span></button><button class="primary sharebtn" id="shareresult">Del resultatet</button><button class="ghost sharetext" id="sharetext">Kopier som tekst til gruppechatten</button>` : ""}
  ${G.meta.prev && rows.some(r => r.thru) ? vsLast(G, teamRows, rows, finished) : ""}
  ${finished && !hold && rows.some(r => r.thru) ? `<button class="ghost tiny" id="replaycer">Se premieutdelingen igjen</button>` : ""}
  ${finished && !hold && G.holes.length && !rematchOf(G) ? `<button class="soft rematch" id="rematch">Revansj? Spill samme rute igjen</button>` : ""}
  ${!finished && !rows.some(r => r.thru) ? `<section class="emptycard busycard">${MASCOT}<div><h3>Ingen slurker ennå</h3><p class="small">${G.mode === "teams" ? "Lagene fører under «Vårt lag» på sine mobiler." : "Dommeren fører under «Dommer»."} Tavla oppdaterer seg selv.</p>${atStart && holes[0] ? `<p class="firststop"><span class="fsemo" aria-hidden="true">${G.teams.filter(t => t.players.length).map(t => `<i>${esc(t.emoji)}</i>`).join("")}</span><span>Alle starter på <b>${esc(holes[0].name)}</b><small>${esc(holes[0].drink)} · par ${holes[0].par}</small></span></p>` : ""}</div></section>` : ""}
  ${cur ? `<section class="sheet nowcard"><span class="no">${(G.meta.current || 0) + 1}</span>
    <div><span class="label">Nå · hull ${(G.meta.current || 0) + 1} av ${holes.length}</span><h3>${esc(cur.name)}</h3><p class="small muted">${PINT}${esc(cur.drink)} · par ${cur.par}</p></div>
    <a class="btn soft" target="_blank" rel="noopener" href="${esc(mapsSearch(cur))}">Kart</a></section>` : ""}
  ${G.mode === "teams" && !finished && !atStart ? raceTrack(G) : ""}
  ${(() => { // a team that hasn't voted on the photo yet gets a shortcut down to it; the block sits far below on a phone
    const myT = G.mode === "teams" && G.status === "live" ? myTeamId(G.gid) : null, pi = (G.meta.awards || []).findIndex(a => /bilde/i.test(a.title));
    if (!myT || !G.byId[myT] || pi < 0 || G.votes[myT]?.[pi] != null) return "";
    const n = G.teams.filter(t => t.photo && t.id !== myT).length;
    return n ? `<button class="tovote" id="tovote"><span class="pcam" aria-hidden="true"></span><span class="grow"><b>Stem på beste lagbilde</b><small>${n} ${n === 1 ? "bilde" : "bilder"} å velge mellom · −${+G.meta.awards[pi].bonus || 0} slag til vinneren</small></span><span aria-hidden="true">↓</span></button>` : ""; })()}
  ${G.mode === "teams" && G.status === "live" && !myT && !readOnly ? `<button class="specjoin" data-go="team"><span class="sjemo" aria-hidden="true">🏌️</span><span class="grow"><b>Lyst til å bli med?</b><small>Lag et nytt lag, eller velg laget ditt hvis det allerede er med.</small></span><span class="sjgo" aria-hidden="true">→</span></button>` : ""}
  ${(pod = podium(G), "")}${pod.length > 1 && ((finished && !hold) || G.mode === "ref") ? `<div class="lbl-row"><strong>Pallen</strong><span>${finished ? "Sluttresultat" : "Akkurat nå"}</span></div>
  <section class="sheet"><div class="podium">${[1, 0, 2].map(k => pod[k] ? `<div class="pl p${Math.min(pod[k].rank, 3)}">${pod[k].rank === 1 ? `<span class="crown">👑</span>` : ""}<span class="pemo">${esc(pod[k].tm.emoji)}</span><strong>${esc(pod[k].tm.name)}</strong>
    <span class="topar ${parClass(pod[k].total)}">${fmtAvg(pod[k].total)}</span><div class="blk">${pod[k].rank}${pod.filter(x => x.rank === pod[k].rank).length > 1 ? `<small class="pdelt">delt</small>` : ""}</div></div>` : "<div></div>").join("")}</div></section>` : ""}
  ${finished ? awardsBlock(G) : ""}
  ${routeBoard(G, finished)}
  ${duelStrip(G)}
  ${(trend = teamTrend(G, teamRows), "")}${teamRows.length ? `<div class="lbl-row"><strong>Lagtavla</strong><span>Snitt mot par, minus bonus</span></div>
  <section class="sheet" style="gap:0">${teamRows.map((t, ti) => { const on = t.started || t.bonus, late = lateTeam(G, t), arr = arrived(G, t.tm.id), tie = tieSpot(teamRows, ti); return `<div data-fk="t:${esc(t.tm.id)}" class="stand ${on ? "m" + Math.min(t.rank, 4) : "ns"} ${on && t.rank === 1 ? "lead" : ""} ${t.tm.id === myT ? "me" : ""}${late ? " late" : ""}${arr ? " arrive" : ""}${tie.next ? " tiea" : ""}${tie.prev ? " tiez" : ""}"><span class="rk"><span aria-hidden="true">${on ? t.rank : "–"}</span><span class="sr-only">${on ? t.rank + ". plass:" : "Ikke startet:"}</span>${on && teamRows.filter(x => x.rank === t.rank && (x.started || x.bonus)).length > 1 ? `<b class="tie">delt</b>` : ""}${trend[t.tm.id] ? `<i class="trend ${trend[t.tm.id]}" aria-label="${trend[t.tm.id] === "up" ? "Klatret" : "Falt"} siden forrige hull">${trend[t.tm.id] === "up" ? "▲" : "▼"}</i>` : ""}</span>
      <div class="who"><strong class="tn"><i aria-hidden="true">${esc(t.tm.emoji)}</i><em>${esc(t.tm.name)}</em>${late ? `<b class="newtag">Ny</b>` : ""}</strong><span>${t.n} ${t.n === 1 ? "spiller" : "spillere"}${G.mode === "teams" ? ` · ${t.tm.done ? "i mål" : "hull " + (Math.min(t.tm.hole, holes.length - 1) + 1)}` : ""}${t.bonus ? ` · bonus −${t.bonus}` : ""}${t.duels ? ` · <span class="dwon">⚔️ ${t.duels === 1 ? "vant duell" : `vant ${t.duels} dueller`}</span>` : ""}</span></div>
      <div class="sc"><span class="topar ${parClass(t.total)}" data-nk="t:${esc(t.tm.id)}">${on ? fmtAvg(t.total) : "–"}</span><span>${!t.started ? (late ? "starter nå" : "ikke startet") : t.bonus ? "snitt " + fmtAvg(t.avg) : "mot par"}</span></div></div>${tie.prev && !tie.next ? tieCap(teamRows, ti, myT, G) : ""}`; }).join("")}</section>` : ""}
  ${feedBlock(G)}
  <div class="lbl-row"><strong>Spillerne</strong><span>${rows.length} stk</span></div>
  ${rows.length && !rows.some(r => r.thru) ? `<section class="sheet plwait">
    <p class="small muted">Tabellen fylles når første hull er ført. Disse er med i kveld:</p>
    <div class="plchips">${G.teams.filter(t => t.players.length && t.id !== "").map(t => `<span class="plteam" style="--nc:${tint(t.k)}"><b>${esc(t.emoji)}</b>${t.players.map(p => `<i>${esc(p.name)}</i>`).join("")}</span>`).join("")}${rows.filter(r => !r.p.teamObj || r.p.tkey === "").map(r => `<span class="plteam"><i>${esc(r.p.name)}</i></span>`).join("")}</div>
  </section>` : `<section class="sheet lazy" style="gap:0">
    ${rows.length ? rows.slice(0, rows.length > 10 && view.plAll !== G.gid ? 8 : 999).map(r => { const rk = 1 + rows.filter(x => x.thru && x.toPar < r.toPar).length; const b = holes.filter((h, i) => Number.isFinite(r.p.scores[i]) && holeTotal(r.p, i) < h.par).length; return `<div data-fk="p:${esc(r.p.id)}" class="stand tappable ${r.thru ? "m" + Math.min(rk, 4) : "ns"} ${rk === 1 && r.thru ? "lead" : ""}" data-pl="${esc(r.p.id)}" role="button" tabindex="0" aria-label="Scorekortet til ${esc(r.p.name)}${r.thru ? `, ${rk}. plass, ${parWords(r.toPar, fmtPar)}, ${r.strokes} slurker etter ${r.thru} hull` : ", ikke startet"}${b ? `, ${b} ${b === 1 ? "birdie" : "birdies"}` : ""}"><span class="rk">${r.thru ? rk : "–"}</span>
      <div class="who"><strong><span class="pn">${esc(r.p.name)}</span>${b ? ` <span class="birds" role="img" title="Hull under par" aria-label="${b} hull under par">🐦<i class="bx">×</i>${b}</span>` : ""}</strong><span class="pmeta">${r.thru}/${holes.length} hull${r.p.teamObj && r.p.tkey !== "" ? `<span class="pt"><span class="sep"> · </span>${esc(r.p.teamObj.emoji)} ${esc(r.p.teamObj.name)}</span>` : ""}</span></div>
      <div class="sc"><span class="topar ${parClass(r.toPar)}">${r.thru ? fmtPar(r.toPar) : "–"}</span><span>${r.thru ? r.strokes + " slurker" : "ikke startet"}</span></div></div>`; }).join("")
      : `<p class="muted">Ingen spillere ennå.</p>`}
    ${rows.length > 10 && view.plAll !== G.gid ? `<button class="ghost tiny feedmore" id="plmore">Vis alle ${rows.length} spillerne</button>` : ""}
  </section>`}
  ${momentsBlock(G, rows, finished)}
  ${paceBlock(G)}
  ${titlesBlock(G, rows)}
  ${albumBlock(G)}
  ${finished ? "" : awardsBlock(G)}
  ${G.mode === "teams" && G.status === "live" && (G.meta.host === DEV || stuckRound(G)) ? `<button class="ghost tiny endbtn" id="endgame">Har noen lag gitt opp? Avslutt runden for alle</button>` : ""}
  ${takeHostBtn(G)}
  ${rows.length && holes.length ? `<div class="lbl-row"><strong>Scorekort</strong><span>○ under par · □ over par</span></div><section class="sheet lazy"><div class="table-wrap"><table class="grid">
    <thead><tr><th>Spiller</th>${holes.map((_, i) => `<th>${i + 1}</th>`).join("")}<th>Tot</th></tr>
    <tr><td class="muted small">Par</td>${holes.map(h => `<td class="muted">${h.par}</td>`).join("")}<td class="muted">${holes.reduce((s, h) => s + h.par, 0)}</td></tr></thead>
    <tbody>${rows.map(r => `<tr><td class="pname" title="${esc(r.p.name)}">${r.p.teamObj && r.p.tkey !== "" ? `<span aria-hidden="true">${esc(r.p.teamObj.emoji)}</span> ` : ""}${esc(r.p.name)}</td>${holes.map((h, i) => {
      const s = r.p.scores[i]; if (!Number.isFinite(s)) return "<td class='muted'><span aria-hidden='true'>·</span><span class='sr-only'>ikke spilt</span></td>";
      const t = holeTotal(r.p, i); return `<td class="${parClass(t - h.par)}"><span class="mk" data-m="${Math.max(-2, Math.min(2, t - h.par))}">${t}</span></td>`;
    }).join("")}<td>${r.thru ? r.strokes : "–"}</td></tr>`).join("")}</tbody></table></div></section>` : ""}`;
}
// Fun titles from the numbers: no voting needed, the scorecard decides.
function computeTitles(G, rows) {
  const holes = G.holes, played = rows.filter(r => r.thru);
  if (played.length < 2 && G.mode !== "teams") return [];
  const count = (p, f) => holes.reduce((s, h, i) => s + (Number.isFinite(p.scores[i]) ? f(p, i, h) : 0), 0);
  const T = [
    ["🐦", "Birdiemaskin", "flest hull under par", p => count(p, (p, i, h) => holeTotal(p, i) < h.par ? 1 : 0), x => x + " hull"],
    ["🎯", "Utfordringsmester", "flest utfordringer klart", p => Object.values(p.ch).filter(Boolean).length, x => x + " stk"],
    ["💦", "Sølekongen", "flest straffer", p => Object.values(p.pen).reduce((s, v) => s + (+v || 0), 0), x => "+" + x],
    ["⚡", "Lynslurken", "færrest slurker totalt", p => { const st = stats(p, holes); return st.thru === holes.length ? 1000 - st.strokes : 0; }, x => (1000 - x) + " slurker"],
    ["🪨", "Fjellet", "flest hull akkurat på par", p => count(p, (p, i, h) => holeTotal(p, i) === h.par ? 1 : 0), x => x + " hull på par"],
  ].map(([e, t, why, f, fmt]) => {
    if (played.length < 2) return null;
    const vals = played.map(r => ({ p: r.p, v: f(r.p) })), best = Math.max(...vals.map(x => x.v));
    if (!(best > 0)) return null;
    const who = vals.filter(x => x.v === best).map(x => x.p);
    if (who.length > 2) return null;
    return { e, t, why, who, val: fmt(best) };
  }).filter(Boolean);
  // Team pace, from the minutes each team spent at every bar.
  if (G.mode === "teams") {
    const laps = G.teams.flatMap(tm => Object.entries(tm.times || {}).map(([i, ms]) => ({ tm, i: +i, ms: +ms })).filter(x => x.ms > 60000 && G.holes[x.i]));
    if (laps.length >= 2 && new Set(laps.map(x => x.tm.id)).size >= 2) {
      const fast = laps.reduce((a, b) => b.ms < a.ms ? b : a), slow = laps.reduce((a, b) => b.ms > a.ms ? b : a);
      const min = ms => Math.round(ms / 60000) + " min";
      T.push({ e: "🚀", t: "Rakettlaget", why: "kortest tid på én bar", who: [{ name: `${fast.tm.emoji} ${fast.tm.name}` }], val: `${min(fast.ms)} på ${G.holes[fast.i].name}` });
      if (slow !== fast && slow.ms - fast.ms > 5 * 60000) T.push({ e: "🐌", t: "Sneglen", why: "lengst tid på én bar", who: [{ name: `${slow.tm.emoji} ${slow.tm.name}` }], val: `${min(slow.ms)} på ${G.holes[slow.i].name}` });
    }
  }
  return T;
}
// Once the round is over: three short lines that tell the story of the night.
function momentsBlock(G, rows, finished) {
  if (!finished) return "";
  const holes = G.holes, played = rows.filter(r => r.thru), M = [];
  // The shot of the night: the best single hole anyone played.
  let shot = null;
  played.forEach(r => holes.forEach((h, i) => { const s = r.p.scores[i]; if (!Number.isFinite(s)) return; const d = holeTotal(r.p, i) - h.par; if (!shot || d < shot.d || (d === shot.d && s < shot.s)) shot = { p: r.p, i, d, s }; }));
  if (shot && shot.d < 0) M.push(["⛳", "Kveldens slag", `${shot.p.name}: ${golfTerm(shot.d, shot.s)[0].replace("!", "").toLowerCase()} på ${holes[shot.i].name}`]);
  // The toughest bar: highest average against par.
  const hard = holes.map((h, i) => { const v = played.map(r => r.p).filter(p => Number.isFinite(p.scores[i])).map(p => holeTotal(p, i) - h.par); return { h, n: v.length, avg: v.length ? v.reduce((a, b) => a + b, 0) / v.length : -99 }; }).filter(x => x.n >= 2).sort((a, b) => b.avg - a.avg)[0];
  if (hard && hard.avg > 0) M.push(["🧱", "Tøffeste hull", `${hard.h.name}, snitt ${fmtAvg(hard.avg)} mot par`]);
  // The bar nobody wanted to leave: longest average stay across the teams.
  if (G.mode === "teams") {
    const stay = holes.map((h, i) => { const v = G.teams.map(t => +(t.times || {})[i]).filter(ms => ms > 60000); return { h, n: v.length, avg: v.length ? v.reduce((a, b) => a + b, 0) / v.length : 0 }; })
      .filter(x => x.n >= Math.min(2, G.teams.length)).sort((a, b) => b.avg - a.avg)[0];
    if (stay && stay.avg >= 10 * 60000) M.push(["🛋️", "Baren ingen ville forlate", `${stay.h.name}, ${Math.round(stay.avg / 60000)} min i snitt`]);
  }
  // The night in numbers.
  const sips = played.reduce((a, r) => a + r.strokes, 0);
  let dist = 0; for (let i = 1; i < holes.length; i++) if (hasPos(holes[i - 1]) && hasPos(holes[i])) dist += km(holes[i - 1], holes[i]);
  if (sips) M.push(["🍻", "Kvelden i tall", `${sips} slurker, ${holes.length} barer${dist ? ", " + fmtKm(dist) + " til fots" : ""}`]);
  if (!M.length) return "";
  return `<section class="moments" aria-label="Kveldens øyeblikk"><span class="label">Kveldens øyeblikk</span>${M.map(([e, t, x]) => `<div class="mom"><span class="me" aria-hidden="true">${e}</span><div><strong>${esc(t)}</strong><span>${esc(x)}</span></div></div>`).join("")}</section>`;
}
function titlesBlock(G, rows) {
  const T = computeTitles(G, rows);
  if (!T.length) return "";
  return `<div class="lbl-row"><strong>Kveldens titler</strong><span>Tallene har talt</span></div>
  <div class="titles">${T.map((x, k) => `<div class="titlecard" style="--nc:${tint(k + 1)}"><span class="te">${x.e}</span><strong>${esc(x.t)}</strong>${x.why ? `<small class="twhy">${esc(x.why)}</small>` : ""}<span class="tw">${esc(listNames(x.who.map(p => p.name)))}</span><span class="tv">${esc(x.val)}</span></div>`).join("")}</div>`;
}
// If the host's phone is gone, a finished team can still end a round where the rest have gone quiet for 30 minutes.
// v469: the host's phone can die mid-evening. Any team can step in as host, in the open: the paper says who did it.
// While the round runs it is always there; after the finish only while a tied award is still waiting for the host.
function tiedOpen(G) {
  return (G.meta.awards || []).some((a, i) => { if (a.winner && G.byId[a.winner]) return false; const c = Object.values(awardResult(G, i).counts), best = Math.max(0, ...c); return best > 0 && c.filter(x => x === best).length > 1; });
}
function takeHostBtn(G) {
  const me = G.byId[myTeamId(G.gid)];
  if (G.mode !== "teams" || !me || G.meta.host === DEV) return "";
  if (!(G.status === "live" || ((G.status === "done" || standings(G).finished) && tiedOpen(G)))) return "";
  return `<button class="ghost tiny endbtn" id="takehost">Verten borte? Ta over som vert</button>`;
}
// v473: «Beste lagbilde» belongs on the front page once the round is over, with the winning photo. Tapping it goes to the award.
function picHero(G) {
  if (G.mode !== "teams") return "";
  const i = (G.meta.awards || []).findIndex(a => /bilde/i.test(a.title)); if (i < 0) return "";
  const { winner } = awardResult(G, i), tm = winner && G.byId[winner]; if (!tm) return "";
  const settled = G.meta.awards[i].winner || G.teams.every(t => G.votes[t.id]?.[i] != null);
  return `<button class="wpic" id="wpic">${tm.photo ? `<img src="${tm.photo}" alt="" loading="lazy" decoding="async">` : `<span class="wpe" aria-hidden="true">📸</span>`}<span><small>Beste lagbilde</small><b>${esc(tm.emoji)} ${esc(tm.name)} ${settled ? "vant" : "leder"}</b></span><span aria-hidden="true">→</span></button>`;
}
function stuckRound(G) {
  const mine = G.byId[myTeamId(G.gid)];
  if (!mine?.done) return false;
  const open = playing(G).filter(t => !t.done);
  return open.length > 0 && open.every(t => Date.now() - (t.holeAt || G.meta.startedAt || 0) > 30 * 60000);
}
// The round as a race: each team's average against par after every hole. Up is better, like a leaderboard.
const TEAM_INK = ["#1f7a4a", "#c08a06", "#2e5a87", "#b8322a", "#3f8f8a", "#8a4f7d"]; // klubbhusfarger: grønn, gull, marine, vinrød, petrol, plomme
function paceBlock(G) {
  if (G.mode !== "teams") return "";
  const n = G.holes.length;
  const lines = G.teams.filter(t => t.players.length).map(t => {
    const upto = t.done ? n : Math.min(t.hole, n);
    const pts = [0];
    for (let k = 0; k < upto; k++) pts.push(t.players.reduce((s, p) => s + [...Array(k + 1).keys()].reduce((a, j) => a + (Number.isFinite(p.scores[j]) ? holeTotal(p, j) - G.holes[j].par : 0), 0), 0) / t.players.length);
    return { t, pts, ink: TEAM_INK[t.k % TEAM_INK.length] };
  }).filter(l => l.pts.length > 1);
  if (lines.length < 2 || Math.max(...lines.map(l => l.pts.length)) < 3) return "";
  // Many teams turn the chart into spaghetti: keep the top five, plus this phone's team.
  let few = "";
  if (lines.length > 5) {
    const order = standings(G).teamRows.map(r => r.tm.id), mine = myTeamId(G.gid);
    const keep = new Set(order.slice(0, 5)); if (mine) keep.add(mine);
    lines.splice(0, lines.length, ...lines.filter(l => keep.has(l.t.id)));
    few = mine && !order.slice(0, 5).includes(mine) ? "Topp 5 og dere" : "Topp 5";
  }
  if (lines.length <= TEAM_INK.length) lines.forEach((l, k) => l.ink = TEAM_INK[k]); // every line its own colour
  const W = 320, H = 170, L = 30, R = 34, T = 12, B = 24;
  const all = lines.flatMap(l => l.pts), lo = Math.floor(Math.min(0, ...all)), hi = Math.ceil(Math.max(0, ...all));
  const span = Math.max(1, hi - lo);
  const x = k => L + (W - L - R) * k / n, y = v => T + (H - T - B) * (v - lo) / span; // under par (negative) sits at the top
  const ticks = []; const step = span > 6 ? 2 : 1; for (let v = lo; v <= hi; v += step) ticks.push(v);
  const fmt = v => v === 0 ? "Par" : (v > 0 ? "+" : "−") + Math.abs(v);
  const grid = ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="${v === 0 ? "g0" : "g"}"/><text x="${L - 6}" y="${y(v) + 3.5}" class="ty">${fmt(v)}</text>`).join("");
  const xs = `<text x="${x(0)}" y="${H - 6}" class="tx">Start</text>` + Array.from({ length: n }, (_, k) => `<text x="${x(k + 1)}" y="${H - 6}" class="tx">${k + 1}</text>`).join("");
  const paths = lines.map(l => `<g class="ln"><path d="${l.pts.map((v, k) => (k ? "L" : "M") + x(k).toFixed(1) + " " + y(v).toFixed(1)).join("")}" stroke="${l.ink}"/>
    ${l.pts.slice(1).map((v, k) => `<circle cx="${x(k + 1)}" cy="${y(v)}" r="3.2" fill="${l.ink}"><title>${esc(l.t.name)} etter hull ${k + 1}: ${fmtAvg(v)}</title></circle>`).join("")}
    <text x="${x(l.pts.length - 1) + 7}" y="${y(l.pts.at(-1)) + 5}" class="em">${esc(l.t.emoji)}</text></g>`).join("");
  return `<div class="lbl-row hfh"><strong>Hull for hull</strong><span>${few ? few + "&nbsp;· opp er bedre" : "Snitt mot par&nbsp;· opp er bedre"}</span></div>
  <section class="sheet pace"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Lagenes snitt mot par etter hvert hull">${grid}${xs}${paths}</svg>
    <div class="legend">${lines.map(l => `<span><i style="background:${l.ink}"></i>${esc(l.t.emoji)} ${esc(l.t.name)}</span>`).join("")}</div></section>`;
}
// One player's own scorecard, hole by hole.
function teamSheet(G, tid) {
  const t = G.byId[tid]; if (!t) return;
  const n = G.holes.length, me = myTeamId(G.gid) === t.id;
  const rows = t.players.map(p => ({ p, st: stats(p, G.holes) })).sort((a, b) => (b.st.thru > 0) - (a.st.thru > 0) || a.st.toPar - b.st.toPar || b.st.thru - a.st.thru);
  const where = t.done ? "I mål" : `Hull ${Math.min(t.hole, n - 1) + 1} av ${n}`;
  openSheet(`<div class="shead"><span class="aemo" aria-hidden="true">${esc(t.emoji)}</span><div><h3>${esc(t.name)}</h3><p class="small muted">${where} · ${teamTag(G, t, me ? t : null).replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ")}</p></div></div>
    ${t.photo ? `<figure class="tsphoto"><img src="${t.photo}" alt="Lagbildet til ${esc(t.name)}"><figcaption>${esc(t.emoji)} ${me ? "Lagbildet deres" : "Lagbildet"}</figcaption></figure>` : G.mode === "teams" && G.status === "live" ? `<p class="tsnopic"><span aria-hidden="true">📷</span> ${me ? "Dere har ikke tatt lagbilde ennå." : "Laget har ikke tatt lagbilde ennå."}</p>` : ""}
    ${G.status === "live" ? `<div class="tsheettrack">${claimTrack(G, t)}</div>` : ""}
    <div class="stack tsplayers" role="list" aria-label="Spillerne, best først">${rows.map(({ p, st }, k) => `<button class="list-btn tsp${st.thru && st.toPar === rows[0].st.toPar && rows[0].st.thru ? " top" : ""}" data-pl="${esc(p.id)}" role="listitem" style="--k:${k}" aria-label="${esc(p.name)}: ${st.thru ? `${parWords(st.toPar, fmtPar)}, ${st.thru} av ${n} hull` : "ikke startet"}. Åpne scorekortet"><span class="tspn" aria-hidden="true">${st.thru ? rows.findIndex(r => r.st.thru && r.st.toPar === st.toPar) + 1 : "–"}</span><span class="grow"><strong>${esc(p.name)}</strong><span class="muted small">${st.thru ? `${st.thru} av ${n} hull · ${st.strokes} ${st.strokes === 1 ? "slurk" : "slurker"}` : "Ikke startet"}</span></span><span class="mk ${st.thru ? parClass(st.toPar) : ""}" aria-hidden="true">${st.thru ? fmtPar(st.toPar) : "–"}</span></button>`).join("")}</div>
    <p class="small muted tshint">Trykk på en spiller for å se scorekortet.</p>
    ${G.mode === "teams" && (!me || G.meta.host === DEV) && !t.hidden ? `<button class="ghost tiny reportbtn" id="tsreport">Rapporter eller skjul laget</button>` : ""}`, el => {
    el.querySelectorAll("[data-pl]").forEach(b => b.onclick = () => playerSheet(data.G || G, b.dataset.pl));
    el.querySelector("#tsreport")?.addEventListener("click", () => reportSheet(data.G || G, { kind: "team", tid: t.id }));
  });
}
// v620: report or hide what other teams put in (App Store guideline 1.2). Hiding works at once on this phone; a report
// also goes to games/<gid>/reports so it can be looked at. The host can take a team or a photo out of the round.
function hideKey(G, key) { const k = "pubgolf.hide." + G.gid, s = new Set(ls.get(k, []) || []); s.add(key); ls.set(k, [...s]); }
function reportSheet(G, what) {
  const t = G.byId[what.tid], host = G.meta.host === DEV && what.tid !== myTeamId(G.gid);
  const isPhoto = what.kind === "photo", label = isPhoto ? "bildet" : "laget";
  openSheet(`<div class="shead"><div><h3 id="rephead">Rapporter eller skjul ${label}</h3><p class="small muted">${isPhoto ? "Et bilde" : "Lagnavnet, lagbildet og spillernavnene"} fra ${esc(t ? t.name : "et lag")}. Det du skjuler, forsvinner bare på denne mobilen.</p></div></div>
    <div class="stack repopts">
      <button class="soft" id="rephide">Skjul ${label} for meg</button>
      <button class="soft" id="repsend">Rapporter som støtende og skjul</button>
      ${host ? `<button class="ghost danger" id="repremove">${isPhoto ? "Slett bildet fra runden" : "Fjern laget fra runden"}</button>` : ""}
    </div>`, el => {
    const key = isPhoto ? "photo:" + what.id : "team:" + what.tid;
    el.querySelector("#rephide").onclick = () => { hideKey(G, key); closeSheet(); toast(isPhoto ? "Bildet er skjult på denne mobilen" : "Laget er skjult på denne mobilen"); refresh(); };
    el.querySelector("#repsend").onclick = () => {
      track("rapport"); put(G.gid, "reports/" + sortKey(), { at: Date.now(), kind: isPhoto ? "photo" : "team", target: String(isPhoto ? what.id : what.tid).slice(0, 80), tid: String(what.tid || "").slice(0, 80), dev: DEV, reason: "støtende" });
      hideKey(G, key); closeSheet(); toast("Takk. Rapporten er sendt, og innholdet er skjult for deg."); refresh();
    };
    el.querySelector("#repremove")?.addEventListener("click", e => {
      const b = e.currentTarget;
      if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = "Sikker? Trykk igjen"; return; }
      if (isPhoto) remove(G.gid, "photos/" + what.id);
      else { remove(G.gid, "teams/" + what.tid); remove(G.gid, "photos/" + what.tid); (t?.players || []).forEach(p => remove(G.gid, "players/" + p.id)); G.album.filter(a => a.tid === what.tid).forEach(a => remove(G.gid, "photos/" + a.id)); }
      closeSheet(); toast(isPhoto ? "Bildet er slettet fra runden" : "Laget er fjernet fra runden"); refresh();
    });
  });
}
function playerSheet(G, pid) {
  const p = G.players.find(x => x.id === pid); if (!p) return;
  const st = stats(p, G.holes), holes = G.holes;
  const birds = holes.filter((h, i) => Number.isFinite(p.scores[i]) && holeTotal(p, i) < h.par).length;
  const pens = Object.values(p.pen).reduce((a, v) => a + (+v || 0), 0), chs = Object.keys(p.ch).length;
  openSheet(`<div class="shead"><span class="aemo" aria-hidden="true">${esc(p.teamObj?.emoji || "⛳")}</span><div><h3>${esc(p.name)}</h3><p class="small muted">${p.teamObj && p.tkey !== "" ? esc(p.teamObj.name) + " · " : ""}${st.thru}/${holes.length} hull</p></div></div>
    <p class="sr-only">${st.thru ? (w => w[0].toUpperCase() + w.slice(1))(parWords(st.toPar, fmtPar)) : "Ikke startet"}, ${st.strokes || 0} slurker, ${birds} ${birds === 1 ? "birdie" : "birdies"}, ${chs} ${chs === 1 ? "utfordring" : "utfordringer"} klart, ${pens} straffeslag.</p>
    <div class="pstats" aria-hidden="true"><span><b class="${parClass(st.toPar)}">${st.thru ? fmtPar(st.toPar) : "–"}</b>mot par</span><span><b>${st.strokes || 0}</b>slurker</span><span><b>${birds}</b>🐦 birdies</span><span><b>${chs}</b>★ klart</span><span><b>${pens}</b>⚑ straff</span></div>
    <div class="pcard" role="list" aria-label="Hull for hull">${holes.map((h, i) => { const s = p.scores[i], done = Number.isFinite(s), t = done ? holeTotal(p, i) : 0;
      const say = `Hull ${i + 1}, ${h.name}, ${h.drink}, par ${h.par}: ${done ? `${s} ${s === 1 ? "slurk" : "slurker"}, ${golfTerm(t - h.par, s)[0].replace(/!$/, "").toLowerCase()}` : "ikke spilt"}${p.ch[i] ? ", utfordringen klart" : ""}${p.pen[i] ? `, ${p.pen[i]} straffeslag` : ""}${done && t !== s ? `, teller ${t}` : ""}.`;
      return `<div class="prow ${done ? "" : "todo"}" role="listitem"><span class="sr-only">${esc(say)}</span><span class="pn" aria-hidden="true">${i + 1}</span><span class="pb" aria-hidden="true"><strong>${esc(h.name)}</strong><small>${esc(h.drink)} · par ${h.par}${p.ch[i] ? " · ★ −1" : ""}${p.pen[i] ? ` · ⚑ +${p.pen[i]}` : ""}</small></span>
        <span class="pv" aria-hidden="true">${done ? `<span class="mk ${parClass(t - h.par)}" data-m="${Math.max(-2, Math.min(2, t - h.par))}">${t}</span><small>${esc(golfTerm(t - h.par, s)[0])}</small>` : "<small>–</small>"}</span></div>`; }).join("")}</div>`, () => {});
}
function albumBlock(G) {
  if (!G.album?.length) { if (data.picSeen?.gid !== G.gid) data.picSeen = { gid: G.gid, init: true, at: {} }; }
  const slot = albumSlot(G);
  if (!G.album?.length) return G.status === "live" && G.mode === "teams" ? `<div class="lbl-row"><strong>Kveldens album</strong><span>tomt ennå</span></div>
  <div class="album">${slot || `<div class="polaroid empty" style="--r:-2deg"><span class="ph" aria-hidden="true">📸</span><span>Trykk «Ta bilde» på hullet, så havner bildet her</span></div>`}</div>` : "";
  // A photo that turns up while this phone is watching drops onto the pile like a print tossed on the table.
  const seen = data.picSeen?.gid === G.gid ? data.picSeen : (data.picSeen = { gid: G.gid, init: false, at: {} }), now = Date.now();
  const age = a => { const key = a.tm.id + "~" + a.hole + "~" + (a.at || 0); if (!(key in seen.at)) seen.at[key] = seen.init ? now : 0; return now - seen.at[key]; };
  const html = `<div class="lbl-row"><strong>Kveldens album</strong><span>${G.album.length} ${G.album.length === 1 ? "bilde" : "bilder"}</span></div>
  <div class="album">${slot}${G.album.map((a, k) => `${G.album.some(b => b.hole !== a.hole) && (!k || G.album[k - 1].hole !== a.hole) ? `<span class="albhole" aria-hidden="true">Hull<b>${a.hole + 1}</b></span>` : ""}<button class="polaroid${age(a) < 900 ? " dropin" : ""}" data-pic="${k}" style="--r:${[-3, 2, -1.5, 3, -2.5, 1][k % 6]}deg${age(a) < 900 ? `;--da:-${age(a)}ms` : ""}" aria-label="Bilde fra ${esc(G.holes[a.hole].name)}, tatt av ${esc(a.tm.name)}"><img src="${a.img}" alt="" loading="lazy" decoding="async"><span>${esc(a.tm.emoji)} ${esc(G.holes[a.hole].name)}</span><small class="pteam">${esc(a.tm.name)}</small></button>`).join("")}</div>`;
  seen.init = true; return html;
}
// v554: while the night runs and this team has nothing from the bar it is at, the album opens with an empty print that takes the picture.
function albumSlot(G) {
  const tm = G.status === "live" && G.mode === "teams" && G.byId[myTeamId(G.gid)];
  if (!tm || tm.done || !G.holes.length) return "";
  const at = Math.min(+tm.hole || 0, G.holes.length - 1);
  if (G.album.some(a => a.tid === tm.id && a.hole === at)) return "";
  const bar = esc(G.holes[at].name);
  return `<button class="polaroid empty addpic" id="albadd" data-hole="${at}" style="--r:-2deg" aria-label="Ta bilde fra ${bar} til albumet"><span class="ph" aria-hidden="true"><i>📸</i></span><span aria-hidden="true">Deres bilde fra ${bar}?</span><small class="pteam" aria-hidden="true">Trykk for å ta det</small></button>`;
}
function openPic(G, k, dir = 0) {
  const a = G.album[k]; if (!a) return;
  openSheet(`<div class="shead"><span class="aemo" aria-hidden="true">${esc(a.tm.emoji)}</span><div><h3>${esc(G.holes[a.hole].name)}</h3><p class="small muted">${G.album.length > 1 ? `${k + 1} av ${G.album.length} · ` : ""}${esc(a.tm.name)} · hull ${a.hole + 1}${a.at ? " · " + new Date(a.at).toLocaleTimeString("nb-NO", { hour: "2-digit", minute: "2-digit" }) : ""}</p></div></div>
    <img class="resultimg albimg" src="${a.img}" alt="Bilde fra ${esc(G.holes[a.hole].name)}, tatt av ${esc(a.tm.name)}">
    ${G.album.length > 1 && G.album.length <= 24 ? `<div class="picdots" aria-hidden="true">${G.album.map((_, j) => `<i class="${j === k ? "on" : ""}"></i>`).join("")}</div>` : ""}
    ${G.album.length > 1 ? `<div class="row albnav"><button class="soft grow" id="picprev" aria-label="Forrige bilde"${k > 0 ? "" : " disabled"}><span aria-hidden="true">←</span> Forrige</button><button class="soft grow" id="picnext" aria-label="Neste bilde"${k < G.album.length - 1 ? "" : " disabled"}>Neste <span aria-hidden="true">→</span></button></div>` : ""}
    <button class="soft picshare" id="picshare"><span aria-hidden="true">📤</span> Del bildet</button>
    ${a.tm.id !== myTeamId(G.gid) ? `<button class="ghost tiny reportbtn" id="picreport">Rapporter eller skjul bildet</button>` : ""}
    ${a.tm.id === myTeamId(G.gid) || G.meta.host === DEV ? `<button class="ghost tiny" id="picdel" style="align-self:center"><span aria-hidden="true">🗑️</span> Slett bildet</button>` : G.album.length > 1 ? `<button class="ghost tiny picdelgap" tabindex="-1" aria-hidden="true" disabled>🗑️ Slett bildet</button>` : ""}`, el => {
    // Only the team that took it (or the host) can take a bad photo back out; two taps, so a thumb slip does nothing.
    el.querySelector("#picreport")?.addEventListener("click", () => reportSheet(data.G || G, { kind: "photo", id: a.id, tid: a.tid }));
    el.querySelector("#picdel")?.addEventListener("click", e => {
      const b = e.currentTarget;
      if (!b.dataset.armed) { b.dataset.armed = 1; b.textContent = "Sikker? Trykk igjen for å slette"; return; }
      if (remove(G.gid, "photos/" + a.id)) { closeSheet(); toast("Bildet er slettet", "🗑️"); refresh(); }
    });
    // v576: a photo from the night can go straight to the group chat: the phone's share sheet, or a download where there is none.
    el.querySelector("#picshare")?.addEventListener("click", async e => {
      const b = e.currentTarget; buzz(10);
      const name = `${slugName(G.meta.name)}-${slugName(G.holes[a.hole].name).replace(/^partee-/, "")}.jpg`;
      try {
        const blob = await (await fetch(a.img)).blob(), file = new File([blob], name, { type: blob.type || "image/jpeg" });
        if (navigator.canShare?.({ files: [file] }) && !IN_CLAUDE) { try { await navigator.share({ files: [file], title: G.meta.name, text: `${a.tm.emoji} ${a.tm.name} på ${G.holes[a.hole].name}` }); return; } catch (err) { if (err?.name === "AbortError") return; } }
        const dl = IN_CLAUDE ? await window.claude.use("downloads").catch(() => null) : null;
        if (dl) { await dl.save({ filename: name, data: blob }); b.textContent = "Lagret ✓"; return; }
        if (IN_CLAUDE || IN_APP || NATIVE) return toast("Trykk lenge på bildet for å lagre det", "📸");
        const link = document.createElement("a"); link.href = URL.createObjectURL(blob); link.download = name; document.body.appendChild(link); link.click(); link.remove();
        b.classList.add("done"); b.innerHTML = `<span aria-hidden="true">✓</span> Lastet ned`; toast("Bildet ligger i nedlastingene", "📸");
      } catch (err) { if (err?.code === "declined") return; toast("Trykk lenge på bildet for å lagre det", "📸"); }
    });
    // Paging keeps the sheet where it is and slides the photo in from the side it came from; a swipe on the photo does the same.
    if (dir) { el.closest(".sheetbg")?.classList.add("paging"); el.querySelector(".resultimg")?.classList.add(dir > 0 ? "fromr" : "froml"); }
    el.querySelector("#picprev")?.addEventListener("click", () => openPic(G, k - 1, -1));
    el.querySelector("#picnext")?.addEventListener("click", () => openPic(G, k + 1, 1));
    const img = el.querySelector(".resultimg");
    swipeFollow(img, d => d > 0 ? k < G.album.length - 1 : k > 0, d => openPic(G, k + d, d));
  });
}
// A team photo, big, wherever it was tapped. With a photo award running it doubles as the ballot.
// v417/v418: a photo in a sheet follows the thumb while swiping (stiff at the ends), pages past 50 px and springs back otherwise.
function swipeFollow(el, can, go) {
  if (!el) return; let sx = null;
  const off = dx => { const d = dx < 0 ? 1 : -1; return can(d) ? dx : dx / 4; };
  const settle = () => { el.style.transition = "transform .25s cubic-bezier(.3,1.4,.5,1)"; el.style.transform = ""; };
  el.addEventListener("touchstart", e => { sx = e.touches[0].clientX; el.style.transition = "none"; }, { passive: true });
  el.addEventListener("touchmove", e => { if (sx === null) return; const x = off(e.touches[0].clientX - sx); el.style.transform = `translateX(${x}px) rotate(${x / 40}deg)`; }, { passive: true });
  el.addEventListener("touchcancel", () => { sx = null; settle(); });
  el.addEventListener("touchend", e => { if (sx === null) return; const dx = e.changedTouches[0].clientX - sx, d = dx < 0 ? 1 : -1; sx = null;
    if (Math.abs(dx) > 50 && can(d)) go(d); else settle(); });
}
function teamPicSheet(G, tid, i = (G.meta.awards || []).findIndex(a => /bilde/i.test(a.title)), dir = 0) {
  const t = G.byId[tid], a = G.meta.awards?.[i]; if (!t?.photo) return;
  const myT = G.mode === "teams" ? myTeamId(G.gid) : null, can = !!a && G.mode === "teams" && myT && G.byId[myT] && t.id !== myT, mv = a && G.votes[myT]?.[i] === t.id;
  // Same order as the photo row, so you can flip through every team photo before you pick one.
  const all = G.teams.filter(x => x.players.length && x.id !== "" && x.photo).sort((x, y) => (x.id === myT) - (y.id === myT)), k = all.findIndex(x => x.id === t.id);
  const nv = a ? Object.values(G.votes || {}).filter(v => v?.[i] === t.id).length : 0;
  openSheet(`<div class="picbig"><span class="label"><span class="pbt">${a ? `<span aria-hidden="true">${AWARD_EMO[a.title] || "📸"}</span> ${esc(a.title)}` : `<span aria-hidden="true">📸</span> Lagbilde`}</span>${all.length > 1 ? `<i class="pbpos"><span class="sr-only">, bilde </span>${k + 1} av ${all.length}${a && G.mode === "teams" ? ` · ${nv} ${nv === 1 ? "stemme" : "stemmer"}` : ""}</i>` : ""}</span>
    <figure class="ppol${dir ? (dir > 0 ? " fromr" : " froml") : ""}${mv ? " myvote" : ""}">${mv ? `<span class="pvrib">Deres stemme</span>` : ""}<img src="${t.photo}" alt="Lagbildet til ${esc(t.name)}"><figcaption>${esc(t.emoji)} ${esc(t.name)}</figcaption></figure>
    ${all.length > 1 ? `<div class="pbnav"><button class="ghost tiny" id="tpprev" aria-label="Forrige lagbilde"${k > 0 ? "" : " disabled"}>← Forrige</button><button class="ghost tiny" id="tpnext" aria-label="Neste lagbilde"${k < all.length - 1 ? "" : " disabled"}>Neste →</button></div>` : ""}
</div>
    ${a && myT === t.id && G.mode === "teams" ? `<button class="soft full ownpic" disabled>Deres eget bilde. Stem på et av de andre</button>` : ""}
    ${can ? (prev => `<button class="${mv ? "soft" : "primary"} full" id="picvote" aria-label="${mv ? "Dere har stemt på dette, angre" : prev ? "Flytt stemmen hit" : "Stem på dette bildet"}: ${esc(t.name)}">${mv ? "✓ Dere har stemt på dette · angre" : prev ? "Flytt stemmen hit 🗳️" : "Stem på dette bildet 🗳️"}</button>${!mv && prev ? `<p class="small muted pvnow">Nå har dere stemt på ${esc(prev.emoji)} ${esc(prev.name)}</p>` : ""}`)(!mv && G.byId[G.votes[myT]?.[i]]) : ""}`, sh => {
    if (dir) sh.closest(".sheetbg")?.classList.add("paging");
    const go = d => { const n = all[k + d]; if (n) teamPicSheet(data.G || G, n.id, i, d); };
    sh.querySelector("#tpprev")?.addEventListener("click", () => go(-1));
    sh.querySelector("#tpnext")?.addEventListener("click", () => go(1));
    swipeFollow(sh.querySelector(".ppol"), d => !!all[k + d], go);
    sh.querySelector("#picvote")?.addEventListener("click", () => {
      const gg = data.G || G, v = { ...(gg.votes[myT] || {}) }, was = gg.byId[v[i]];
      if (v[i] === t.id) delete v[i]; else { v[i] = t.id; buzz(20); view.voteAt = { k: i + ":" + t.id, at: Date.now() }; }
      put(gg.gid, "votes/" + myT, v); track("stemme"); closeSheet(); toast(v[i] ? (was && was.id !== t.id ? `Stemmen er flyttet fra ${was.name} til ${t.name}` : `Stemme lagt på ${t.name}`) : "Stemmen er trukket", v[i] ? "🗳️" : "↩️"); refresh();
      // Back on the board: slide the photo you just voted for into view, so you see the ballot land on it.
      if (v[i]) requestAnimationFrame(() => { const f = app.querySelector(`.photorow figure[data-picview="${i}"][data-t="${CSS.escape(t.id)}"]`), r = f?.parentElement; if (r) r.scrollTo({ left: f.offsetLeft - (r.clientWidth - f.offsetWidth) / 2, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }); }); // sideways only, the page stays put
    });
  });
}
// v551: who still has to vote on the team photo, as small chips, with your own team first and lit when it hasn't voted.
// v557: the settled photo award says how it went for the team holding the phone, not «tap the one you like».
function picResult(G, teams, winner, counts, myT, a) {
  const st = n => `${n} ${n === 1 ? "stemme" : "stemmer"}`, w = G.byId[winner], wn = counts[winner] || 0, of = teams.length;
  const tail = wn ? ` med ${wn} av ${of} ${of === 1 ? "stemme" : "stemmer"}` : "";
  // v593: the host picked the winner before anyone voted; say so instead of «Dere fikk ingen stemmer»
  if (a.winner && !Object.values(counts).some(Boolean)) return `<p class="awres${myT && myT === winner ? " won" : ""}">${myT && myT === winner ? `<b>Verten kåret dere!</b> <span>−${+a.bonus || 0} slag er trukket fra totalen.</span>` : `<span aria-hidden="true">🎩</span> Verten kåret ${esc(w.emoji)} ${esc(w.name)}.`}</p>`;
  if (myT && myT === winner) return `<p class="awres won"><b>Dere vant${tail}!</b> <span>−${+a.bonus || 0} slag er trukket fra totalen.</span></p>`;
  if (myT && G.byId[myT]) { const mine = counts[myT] || 0; return `<p class="awres">${mine ? `Dere fikk ${st(mine)}.` : `Dere fikk ingen stemmer denne gangen.`} <span>${esc(w.name)} vant${tail}.</span></p>`; }
  return `<p class="awres">${esc(w.emoji)} ${esc(w.name)} vant${tail}.</p>`;
}
// v627: the night is over and some teams still owe a vote. Instead of the winner, the board says what is missing and who,
// and the prize-giving starts on every phone by itself when the last vote is in.
function voteGate(G) {
  const left = votesPending(G), myT = myTeamId(G.gid), mine = left.some(t => t.id === myT), host = G.meta.host === DEV;
  const mins = Math.max(1, Math.ceil((CER_WAIT - (Date.now() - G.meta.endedAt)) / 60000));
  const others = left.filter(t => t.id !== myT);
  return `<section class="votegate" role="status">
    <span class="label">Alle lagene er i mål</span>
    <h2>${mine ? "Stem først, så kommer vinneren" : "Premieutdelingen venter på stemmene"}</h2>
    <p>${mine ? "Kåringene gir minus på tavla og kan snu resultatet. Når alle har stemt, starter premieutdelingen av seg selv." : "Dere har stemt. Premieutdelingen starter av seg selv når de siste stemmene er inne."}</p>
    <p class="vgwho"><span class="vwl">Mangler</span>${mine ? `<span class="vwc me">Dere</span>` : ""}${others.map(t => `<span class="vwc"><i aria-hidden="true">${esc(t.emoji)}</i> ${esc(t.name)}</span>`).join("")}</p>
    <div class="vgacts">${mine ? `<button class="primary" id="vgvote">Stem nå</button>` : ""}<button class="ghost tiny" id="vgnow">${host ? "Del ut premiene nå" : "Vis vinneren nå"}</button></div>
    <p class="small muted">Senest om ${mins} min deles premiene ut uansett.</p>
  </section>`;
}
function voteWait(G, teams, i, myT, photos) {
  if (teams.length < 2 || photos.length < 2) return "";
  const left = teams.filter(t => G.votes[t.id]?.[i] == null).sort((x, y) => (y.id === myT) - (x.id === myT));
  if (!left.length) return `<p class="vwait vdone"><span aria-hidden="true">✓</span> Alle lagene har stemt</p>`;
  return `<p class="vwait"><span class="vwl">Venter på stemme fra</span>${left.map(t => `<span class="vwc${t.id === myT ? " me" : ""}">${t.id === myT ? "Dere" : `<i aria-hidden="true">${esc(t.emoji)}</i> ${esc(t.name)}`}</span>`).join("")}</p>`;
}
function awardsBlock(G) {
  const awards = G.meta.awards;
  if (!awards.length) return "";
  const voting = G.mode === "teams", myT = voting ? myTeamId(G.gid) : null, mine = myT && G.byId[myT];
  const teams = G.teams.filter(t => t.players.length && t.id !== "");
  // v438: a referee round with no teams has nobody to give an award to, so the section stays away instead of saying «Legg til lag først»
  if (!voting && !teams.length) return "";
  const canAdd = !voting || G.meta.host === DEV;
  const voted = voting ? teams.filter(t => Object.keys(G.votes[t.id] || {}).length).length : 0;
  const ideas = canAdd ? (JUL ? [...JUL_AWARD_IDEAS, ...AWARD_IDEAS] : AWARD_IDEAS).filter(x => !awards.some(a => a.title.toLowerCase() === x.toLowerCase())).slice(0, 4) : [];
  return `<div class="lbl-row" id="awardsec"><strong>Kåringer</strong><span>${voting ? (teams.length > 1 ? (awards.length && awards.every(a => a.winner) ? (awards.length > 1 ? "Alle kåringene er avgjort" : "Kåringen er avgjort") : G.status === "done" && voted < teams.length ? `Stem nå! ${voted} av ${teams.length} har stemt` : `${voted} av ${teams.length} lag har stemt`) : "Lagene stemmer") : "Vinnerlaget får bonus"}</span></div>
  <section class="sheet">
    <div class="stack" style="gap:0">${awards.map((a, i) => [a, i]).sort((x, y) => /bilde/i.test(y[0].title) - /bilde/i.test(x[0].title)).map(([a, i]) => { // the team photo award goes first: it is the one people play for
      const { winner, counts } = awardResult(G, i);
      const myVote = mine ? G.votes[myT]?.[i] : null;
      const opts = teams.filter(t => !voting || t.id !== myT);
      // v557: once it is settled (the host picked, or the night is over and every team has voted) the strip opens on the winner instead
      const settled = !!winner && (!!a.winner || (G.status === "done" && teams.every(t => G.votes[t.id]?.[i] != null)));
      const isPic = /bilde/i.test(a.title), photos = isPic ? teams.filter(t => t.photo).sort((x, y) => settled ? (y.id === winner) - (x.id === winner) : (x.id === myT) - (y.id === myT)) : []; // your own photo last: the strip opens on the ones you can vote for
      const picVote = voting && isPic; // photo awards are voted on the photos themselves, not by team name
      // A new leader in an award gets crowned on screen: the trophy line stamps in and the bonus chip turns gold.
      const wk = G.gid + ":" + i, ww = (view.awWin ||= {}); if (wk in ww && ww[wk] !== winner && winner) (view.awAt ||= {})[wk] = Date.now(); ww[wk] = winner;
      const ce = winner && view.awAt?.[wk] ? Date.now() - view.awAt[wk] : 1e9, crown = ce < 1400;
      return `<div class="award${isPic ? " picaw" : ""}${winner ? " haswin" : ""}${crown ? " crown" : ""}"${crown ? ` style="--cr:-${ce}ms"` : ""}>
      <span class="aemo" aria-hidden="true">${AWARD_EMO[a.title] || "⭐"}</span>
      <div class="ab"><div class="spread"><strong>${esc(a.title)}</strong><span class="chip abon" title="Vinneren får ${a.bonus} slag i trekk">−${a.bonus}</span></div>
        ${photos.length ? `<div class="photorow">${photos.map(t => `<figure class="${winner === t.id ? "won" : ""} ${voting && mine && t.id !== myT ? "votable" : ""} ${voting && myVote === t.id ? "myvote" : ""}${voting && mine && t.id === myT && !settled ? " own" : ""}${view.voteAt && view.voteAt.k === i + ":" + t.id && Date.now() - view.voteAt.at < 900 ? " pop" : ""}" data-picview="${i}" data-t="${esc(t.id)}" role="button" tabindex="0" aria-label="Se lagbildet til ${esc(t.name)}${voting && mine && t.id !== myT ? " og stem" : ""}">${(va => va < 1400 ? `<i class="vdrop" aria-hidden="true" style="--vd:-${va}ms">🗳️</i>` : "")(view.voteAt && view.voteAt.k === i + ":" + t.id && myVote === t.id ? Date.now() - view.voteAt.at : 1e9)}${voting && myVote === t.id ? `<span class="myribbon">Deres stemme</span>` : ""}${voting && mine && t.id === myT && !settled ? `<span class="myribbon ownrib">Deres bilde</span>` : ""}${settled && t.id === winner ? `<span class="winrib" aria-hidden="true">Vinner</span>` : ""}<img src="${t.photo}" alt="Lagbildet til ${esc(t.name)}" loading="lazy" decoding="async">${counts[t.id] ? `<b class="pvc">${counts[t.id]}</b>` : ""}<figcaption>${esc(t.emoji)} ${esc(t.name)}</figcaption></figure>`).join("")}</div>${photos.length > 2 ? `<div class="prdots" aria-hidden="true">${photos.map(t => `<i data-t="${esc(t.id)}" class="${voting && myVote === t.id ? "mv" : ""}${winner === t.id ? " wn" : ""}"></i>`).join("")}</div>` : ""}` : ""}
        ${winner ? `<span class="small awin"${photos.length ? ` data-seewin="${esc(winner)}" role="button" tabindex="0" title="Vis bildet"` : ""}>🏆 ${esc(G.byId[winner].emoji)} ${esc(G.byId[winner].name)} <em><span class="nw">${!voting || a.winner || (G.status === "done" && teams.every(t => G.votes[t.id]?.[i] != null)) ? "vant" : `leder${counts[winner] ? ` med ${counts[winner]} ${counts[winner] === 1 ? "stemme" : "stemmer"}` : ""}`}</span> <span class="nw">· −${a.bonus} slag</span></em></span>` : (() => { // a shared top: say so, and that one more vote settles it
          const best = Math.max(0, ...Object.values(counts)), tied = Object.keys(counts).filter(k => counts[k] === best);
          return voting && best && tied.length > 1 && !a.winner ? `<span class="small atie">⚖️ ${tied.length > 3 ? `${tied.length} lag har ${best} ${best === 1 ? "stemme" : "stemmer"} hver` : `Likt mellom ${esc(listNames(tied.map(k => G.byId[k].name)))}`}. ${G.status === "done" && teams.every(t => G.votes[t.id]?.[i] != null) ? (G.meta.host === DEV ? "Alle har stemt. Du som vert avgjør:" : "Alle har stemt, så verten avgjør.") : `Én stemme til avgjør${G.meta.host === DEV ? ", eller du som vert kan avgjøre:" : "."}`}</span>${G.meta.host === DEV ? `<div class="hostpick">${tied.map(k => `<button class="pen" data-award="${i}" data-t="${esc(k)}">${esc(G.byId[k].emoji)} ${esc(G.byId[k].name)}</button>`).join("")}</div>` : ""}` : ""; })()}${voting && a.winner && G.meta.host === DEV ? `<button class="ghost tiny hostundo" data-award="${i}" data-t="${esc(a.winner)}">↩ Angre vertens valg</button>` : ""}
        ${picVote ? (photos.length ? (settled ? picResult(G, teams, winner, counts, myT, a) : mine && photos.some(t => t.id !== myT) ? (myVote && G.byId[myVote] ? voteNote(G.byId[myVote], "bilde", i, myVote) : `<span class="small muted phint">Trykk på bildet dere liker best. Eget lag teller ikke.</span>`) : "") + (a.winner ? "" : voteWait(G, teams, i, myT, photos)) : `<span class="small muted">Ingen lagbilder ennå. Det første laget som tar et, leder kåringen.</span>`) + (mine && !mine.photo && G.status !== "done" ? `<button class="soft picnudge" id="picnudge">📸 Dere er ikke med ennå. Ta lagbilde nå</button>` : "") : `<div class="row" style="gap:6px">${opts.length ? opts.map(t => voting
          ? `<button class="pen ${myVote === t.id ? "won" : ""}${view.voteAt && view.voteAt.k === i + ":" + t.id && Date.now() - view.voteAt.at < 900 ? " pop" : ""}" data-vote="${i}" data-t="${esc(t.id)}" ${mine ? "" : "disabled"}>${(va => va < 1400 ? `<i class="vdrop" aria-hidden="true" style="--vd:-${va}ms">🗳️</i>` : "")(view.voteAt && view.voteAt.k === i + ":" + t.id && myVote === t.id ? Date.now() - view.voteAt.at : 1e9)}${esc(t.emoji)} ${esc(t.name)}${counts[t.id] ? ` <b class="vc">${counts[t.id]}</b>` : ""}</button>`
          : `<button class="pen ${winner === t.id ? "won" : ""}" data-award="${i}" data-t="${esc(t.id)}">${winner === t.id ? "🏆 " : ""}${esc(t.name)}</button>`).join("")
          : `<span class="small muted">${voting ? "Trenger minst ett lag til" : "Legg til lag først"}</span>`}</div>${voting && mine && opts.length && !settled ? (myVote && G.byId[myVote] ? voteNote(G.byId[myVote], "lag", i, myVote) : `<span class="small muted phint">Trykk på laget dere vil gi kåringen. Eget lag er ikke med.</span>`) : ""}`}</div></div>`; }).join("")}</div>
    ${canAdd ? `<form class="row" id="addaward" style="flex-wrap:nowrap"><input id="in-awardname" placeholder="Egen kåring" aria-label="Ny kåring" maxlength="40" enterkeyhint="done" autocapitalize="sentences"><button type="submit" class="soft">Legg til</button></form>${ideas.length ? `<div class="awideas"><span class="small muted">Eller ta en av disse:</span>${ideas.map(x => `<button class="camchip" data-awidea="${esc(x)}">${AWARD_EMO[x] || "⭐"} ${esc(x)}</button>`).join("")}</div>` : ""}` : ""}
  </section>`;
}
// Live reordering: a row that changes place slides from where it was (FLIP), and one that climbed flashes gold.
function flipRows() {
  const els = [...app.querySelectorAll("[data-fk]")], prev = view.flipPos, now = {};
  els.forEach(el => { now[el.dataset.fk] = { y: el.offsetTop, i: [...el.parentElement.children].indexOf(el) }; });
  // Runners on «Løpet» walk from the hole they were on to the new one instead of popping there.
  app.querySelectorAll(".runner[data-rk]").forEach(el => { now["r:" + el.dataset.rk] = { x: el.offsetLeft, i: -1 }; });
  view.flipPos = now;
  if (prev && !matchMedia("(prefers-reduced-motion: reduce)").matches) app.querySelectorAll(".runner[data-rk]").forEach(el => { const a = prev["r:" + el.dataset.rk], dx = a ? a.x - el.offsetLeft : 0;
    if (dx < -2) { el.animate([{ translate: `${dx}px 0` }, { translate: `${dx / 2}px -14px`, offset: .45 }, { translate: "0 0" }], { duration: 900, easing: "cubic-bezier(.3,.7,.3,1)" }); el.classList.remove("landed"); void el.offsetWidth; el.classList.add("landed");
      // v543: the lane's label lights up with the new bar, and the dot the team just left turns green with a pop.
      const lane = el.closest(".lane"), lh = lane?.querySelector(".lhole"), dot = [...(lane?.querySelectorAll(".track i.past") || [])].pop();
      [lh, dot].forEach(x => { if (!x) return; x.classList.remove("moved"); void x.offsetWidth; x.classList.add("moved"); }); } });
  if (!prev || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  els.forEach(el => { const a = prev[el.dataset.fk], b = now[el.dataset.fk]; if (!a || a.i === b.i) return;
    const dy = a.y - b.y; if (!dy) return;
    el.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 520, easing: "cubic-bezier(.2,.8,.3,1)" });
    if (b.i < a.i) { el.classList.remove("climb"); void el.offsetWidth; el.classList.add("climb"); } });
}
function bindBoard(G) {
  app.querySelectorAll("[data-fteam]").forEach(b => b.onclick = e => { e.stopPropagation(); buzz(8); teamSheet(data.G || G, b.dataset.fteam); });
  // A scorecard wider than the phone fades out at the edge it continues past, so it reads as "swipe for more".
  // Tapping the leader line slides its photo into view and gives it a nudge: on a narrow phone it can sit off to the side.
  app.querySelectorAll("[data-seewin]").forEach(el => { const go = () => { const f = el.parentElement.querySelector(`.photorow figure[data-t="${CSS.escape(el.dataset.seewin)}"]`); if (!f) return; f.scrollIntoView({ inline: "center", block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); f.classList.remove("ping"); void f.offsetWidth; f.classList.add("ping"); setTimeout(() => f.classList.remove("ping"), 1100); }; el.onclick = go; el.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } }; });
  // A re-render (someone else votes, a score comes in) rebuilds the photo row; keep it where the viewer left it.
  // Scroll anchoring is paused for that moment: with it on, Chrome moved the whole page up when the row came back scrolled.
  app.querySelectorAll(".photorow").forEach((w, n) => { const k = "pr" + n, x = (view.rowX ||= {})[k]; if (x) { const de = document.documentElement; de.style.overflowAnchor = "none"; w.scrollLeft = x; requestAnimationFrame(() => requestAnimationFrame(() => { de.style.overflowAnchor = ""; })); } w.addEventListener("scroll", () => { view.rowX[k] = w.scrollLeft; }, { passive: true }); });
  // Read every edge first, then write the classes: one layout per render instead of one per row (it showed on slow phones).
  const edge = w => [w.scrollLeft + w.clientWidth < w.scrollWidth - 2, w.scrollLeft > 2], mark = (w, [m, l]) => { w.classList.toggle("more", m); w.classList.toggle("less", l); };
  const wraps = [...app.querySelectorAll(".table-wrap, .photorow")], edges = wraps.map(edge);
  flipRows();
  wraps.forEach((w, n) => { mark(w, edges[n]); w.addEventListener("scroll", () => mark(w, edge(w)), { passive: true }); });
  // v535: dots under a photo row that doesn't fit: they say there are more pictures, follow the scroll, and jump to a picture on tap.
  app.querySelectorAll(".photorow + .prdots").forEach(d => { const r = d.previousElementSibling, figs = [...r.querySelectorAll("figure")], dots = [...d.children]; let raf = 0;
    const paint = () => { raf = 0; const fit = r.scrollWidth <= r.clientWidth + 2; d.hidden = fit; if (fit) return; const rb = r.getBoundingClientRect();
      figs.forEach((f, k) => { const b = f.getBoundingClientRect(), seen = Math.min(rb.right, b.right) - Math.max(rb.left, b.left); dots[k]?.classList.toggle("on", seen > b.width * .6); }); };
    paint(); r.addEventListener("scroll", () => { if (!raf) raf = requestAnimationFrame(paint); }, { passive: true });
    dots.forEach((x, k) => x.addEventListener("click", () => { const f = figs[k]; if (f) r.scrollTo({ left: r.scrollLeft + f.getBoundingClientRect().left - r.getBoundingClientRect().left - (r.clientWidth - f.offsetWidth) / 2, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }); })); });
  tickNums();
  if (view.again) { const r = document.getElementById("gorematch") || document.getElementById("rematch"); if (r) { delete view.again; requestAnimationFrame(() => { r.scrollIntoView({ block: "center" }); r.classList.add("ping"); setTimeout(() => r.classList.remove("ping"), 1600); }); } }
  document.getElementById("tovote")?.addEventListener("click", () => { const f = [...app.querySelectorAll(".lbl-row strong")].find(x => x.textContent === "Kåringer")?.parentElement; if (!f) return; buzz(); const calm = matchMedia("(prefers-reduced-motion: reduce)").matches; f.scrollIntoView({ block: "start", behavior: calm ? "auto" : "smooth" }); const r = f.nextElementSibling?.querySelector(".photorow"); if (r) { r.classList.remove("ping"); void r.offsetWidth; r.classList.add("ping"); setTimeout(() => r.classList.remove("ping"), 1600); } });
  app.querySelector(".specjoin")?.addEventListener("click", () => { view.tab = "team"; buzz(); rerender(); window.scrollTo(0, 0); slideIn(-1); });
  // The podium builds itself the first time it scrolls into view: bronze, silver, then gold.
  const pod = app.querySelector(".podium");
  if (pod && view.podSeen !== G.gid && "IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    pod.classList.add("wait");
    const io = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; io.disconnect(); view.podSeen = G.gid; pod.classList.replace("wait", "rise"); }, { threshold: .6 });
    io.observe(pod);
  }
  app.querySelectorAll("[data-pl]").forEach(el => el.onclick = () => playerSheet(G, el.dataset.pl));
  app.querySelector("#albadd")?.addEventListener("click", e => { const g = data.G || G, tm = g.byId[myTeamId(g.gid)]; if (tm) takePhoto(g, tm, +e.currentTarget.dataset.hole); });
  // The print lifts off the pile first, then the sheet takes over.
  app.querySelectorAll("[data-pic]").forEach(b => b.onclick = () => {
    if (b.classList.contains("lift")) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return openPic(G, +b.dataset.pic);
    b.classList.add("lift"); buzz(8); setTimeout(() => { b.classList.remove("lift"); openPic(data.G || G, +b.dataset.pic); }, 170);
  });
  // Both share buttons answer the tap: the picture one shows it is working, the text one ticks off once copied.
  document.getElementById("shareresult")?.addEventListener("click", async e => { const b = e.currentTarget; if (b.classList.contains("busy")) return; buzz(); b.classList.add("busy"); const was = b.innerHTML; b.innerHTML = `Lager bildet <span class="spinner"></span>`;
    try { await shareResult(G); } finally { if (b.isConnected) { b.classList.remove("busy"); b.innerHTML = was; } } });
  document.getElementById("storyopen")?.addEventListener("click", () => { buzz(); storyOpen(data.G || G); });
  document.getElementById("sharetext")?.addEventListener("click", async e => { const b = e.currentTarget; buzz(); const ok = await shareText(G); if (ok && b.isConnected) { const was = b.innerHTML; b.innerHTML = "✓ Kopiert, lim inn i chatten"; b.classList.add("done"); setTimeout(() => { if (b.isConnected) { b.innerHTML = was; b.classList.remove("done"); } }, 2400); } });
  // Same bars, fresh challenges, a new code: the losers usually want another go.
  document.getElementById("gorematch")?.addEventListener("click", () => { buzz(); go({ name: "game", gid: rematchOf(G), jd: lastTeam(G) }); window.scrollTo(0, 0); });
  document.getElementById("replaycer")?.addEventListener("click", () => { buzz(); ceremony(data.G || G); });
  document.getElementById("vgvote")?.addEventListener("click", () => { const t = document.getElementById("awardsec"); if (!t) return; buzz(10); t.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); });
  document.getElementById("vgnow")?.addEventListener("click", () => { cerGo[G.gid] = true; buzz(20); refresh(); });
  document.getElementById("rbshare")?.addEventListener("click", () => { buzz(); shareRoute(G); });
  document.getElementById("rematch")?.addEventListener("click", () => {
    const base = G.meta.name.replace(/^Revansj: /, "");
    draft = { step: 2, name: ("Revansj: " + base).slice(0, 60), area: G.meta.area || "", count: G.holes.length, price: G.meta.price || "blandet",
      holes: withChallenges(G.holes.map(({ challenge, ...h }) => ({ ...h }))), busy: false, note: "Samme barer som sist. Nye utfordringer og ny kode.", players: G.mode === "teams" ? [] : G.players.map(p => ({ name: p.name, team: p.team || "" })), mode: G.mode, from: G.gid, jd: lastTeam(G), prev: resultSnap(G), jul: !!G.meta.jul };
    buzz(); go({ name: "create" }); window.scrollTo(0, 0);
  });
  document.getElementById("feedmore")?.addEventListener("click", () => { view.feedAll = G.gid; buzz(); rerender(); });
  document.getElementById("racemore")?.addEventListener("click", () => { view.raceAll = view.raceAll === G.gid ? "" : G.gid; buzz(); rerender(); document.getElementById("racemore")?.focus({ preventScroll: true }); });
  // A long player list shows the top eight; the rest open in place.
  document.getElementById("plmore")?.addEventListener("click", () => { view.plAll = G.gid; buzz(); rerender(); });
  document.getElementById("wpic")?.addEventListener("click", () => { buzz(); document.getElementById("awardsec")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" }); });
  document.getElementById("takehost")?.addEventListener("click", e => {
    const btn = e.currentTarget, me = G.byId[myTeamId(G.gid)]; if (!me) return;
    if (!btn.dataset.armed) {
      btn.dataset.armed = 1; btn.classList.add("armed"); buzz(20);
      btn.textContent = "Trykk igjen for å bli vert. Det står i avisa";
      setTimeout(() => { if (btn.isConnected && btn.dataset.armed) { delete btn.dataset.armed; btn.classList.remove("armed"); btn.textContent = "Verten borte? Ta over som vert"; } }, 5000);
      return;
    }
    if (put(G.gid, "", { ...G.meta, host: DEV })) { feedPost(G.gid, `${me.name} tok over som vert`, "🎩"); toast("Nå er dere vert. Dere kan avslutte runden og avgjøre likt i kåringene", "🎩"); }
    buzz(40); refresh();
  });
  document.getElementById("endgame")?.addEventListener("click", e => {
    const btn = e.currentTarget, out = playing(G).filter(t => !t.done).length;
    if (!btn.dataset.armed) { // first tap arms it and says what ending now means; it calms down again if nobody follows up
      btn.dataset.armed = 1; btn.classList.add("armed"); buzz(20);
      btn.textContent = `${out ? `${out} lag er ikke i mål. ` : ""}Trykk igjen for å kåre vinneren nå`;
      setTimeout(() => { if (btn.isConnected && btn.dataset.armed) { delete btn.dataset.armed; btn.classList.remove("armed"); btn.textContent = "Har noen lag gitt opp? Avslutt runden for alle"; } }, 5000);
      return;
    }
    cerGo[G.gid] = true; // v627: «kåre vinneren nå» means now on this phone, votes or not
    if (put(G.gid, "", { ...G.meta, status: "done", endedAt: Date.now() })) feedPost(G.gid, "Verten avsluttet runden", "🏁");
    buzz(60); refresh(); window.scrollTo(0, 0);
  });
  app.querySelectorAll("[data-award]").forEach(el => el.onclick = () => {
    const awards = G.meta.awards.map(a => ({ ...a })), a = awards[+el.dataset.award];
    a.winner = a.winner === el.dataset.t ? "" : el.dataset.t; if (a.winner) { confetti(); buzz(); }
    // v437: say what just happened, and that a second tap undoes it, so a slip of the thumb is easy to fix
    if (put(G.gid, "", { ...G.meta, awards })) { const t = G.byId[el.dataset.t]; toast(a.winner ? `${t?.name || "Laget"} vant «${a.title}», −${+a.bonus || 0} slag. ${G.mode === "teams" ? "Du kan angre under kåringen" : "Trykk igjen for å angre"}` : `Ingen vinner i «${a.title}» ennå`, a.winner ? "🏆" : "↩️"); }
    refresh();
  });
  // A photo opens big first: you vote on what you can actually see.
  app.querySelectorAll("[data-picview]").forEach(el => {
    const open = () => teamPicSheet(data.G || G, el.dataset.t, +el.dataset.picview);
    el.onclick = open; el.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } };
  });
  app.querySelectorAll("[data-vote]").forEach(el => el.onclick = () => {
    const myT = myTeamId(G.gid); if (!myT) return;
    const v = { ...(G.votes[myT] || {}) }, i = el.dataset.vote;
    const was = v[i] === el.dataset.t;
    if (was) delete v[i]; else { v[i] = el.dataset.t; buzz(20); view.voteAt = { k: i + ":" + el.dataset.t, at: Date.now() }; }
    // The tapped button stays under the thumb: the lines above it change height when the lead changes hands.
    const y0 = el.getBoundingClientRect().top, sel = `[data-vote="${CSS.escape(i)}"][data-t="${CSS.escape(el.dataset.t)}"]`;
    put(G.gid, "votes/" + myT, v); if (was) toast("Stemmen er trukket", "↩️"); refresh();
    const nb = app.querySelector(sel); if (nb) { const dy = nb.getBoundingClientRect().top - y0; if (Math.abs(dy) > 2) window.scrollBy(0, dy); }
  });
  document.getElementById("picnudge")?.addEventListener("click", () => { const tm = G.byId[myTeamId(G.gid)]; if (tm) takePhoto(G, tm); });
  app.querySelectorAll("[data-awidea]").forEach(b => b.onclick = () => { buzz(); toast(`«${b.dataset.awidea}» er med i kåringene`, AWARD_EMO[b.dataset.awidea] || "⭐"); put(G.gid, "", { ...G.meta, awards: [...G.meta.awards, { title: b.dataset.awidea, bonus: 1, winner: "" }] }); refresh(); });
  const f = document.getElementById("addaward");
  if (f) f.onsubmit = e => {
    e.preventDefault(); const inp = document.getElementById("in-awardname"), title = inp.value.trim().slice(0, 40); if (!title) return;
    inp.value = ""; put(G.gid, "", { ...G.meta, awards: [...G.meta.awards, { title, bonus: 1, winner: "" }] }); refresh();
  };
}

/* ---------- shareable result picture ---------- */
// Who stands on the podium: teams when there are any, otherwise each player (a referee round without teams).
function podium(G) {
  const { rows, teamRows } = standings(G), t = teamRows.filter(r => r.started || r.bonus);
  if (t.length) return t;
  return rows.filter(r => r.thru).map(r => ({ rank: 1 + rows.filter(x => x.thru && x.toPar < r.toPar).length, total: r.toPar, strokes: r.strokes, solo: true, tm: { name: r.p.name, emoji: soloEmoji(G, r.p.name) } }));
}
async function resultCanvas(G) { // a framed club certificate, sized for stories and feeds
  const { rows } = standings(G), top = podium(G);
  const W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d"), ink = "#16291f", green = "#1f6b45", greenD = "#123f29", gold = "#e0ae35", cream = "#fbf3dc", paper = "#f6eedb";
  try { await document.fonts.ready; } catch {}
  const serif = (px, w = 800, it = false) => `${it ? "italic " : ""}${w} ${px}px Rokkitt, Georgia, serif`, body = (px, w = 700) => `${w} ${px}px Figtree, system-ui, sans-serif`;
  const emo = px => `${px}px system-ui, 'Apple Color Emoji', 'Noto Color Emoji'`;
  const rr = (X, Y, w, h, r, fill, stroke, lw = 0) => { x.beginPath(); x.roundRect(X, Y, w, h, r); if (fill) { x.fillStyle = fill; x.fill(); } if (lw) { x.lineWidth = lw; x.strokeStyle = stroke; x.stroke(); } };
  const fit = (t, px, maxW, font) => { let s = px; x.font = font(s); while (x.measureText(t).width > maxW && s > 20) x.font = font(--s); return s; };
  // Shrink a little, then cut with an ellipsis: long team names stay readable on a phone screen.
  const clip = (t, px, min, maxW, font) => { let s = px; x.font = font(s); while (x.measureText(t).width > maxW && s > min) x.font = font(--s); let u = t; while (x.measureText(u).width > maxW && u.length > 3) u = u.slice(0, -2).trimEnd() + "…"; return u; };
  // v624: the share picture writes its labels in ordinary letters, no spaced capitals.
  const spaced = (t, X, Y) => { x.save(); x.textAlign = "center"; x.fillText(t, X, Y); x.restore(); };
  // argyle green field
  x.fillStyle = green; x.fillRect(0, 0, W, H);
  x.fillStyle = "rgba(0,0,0,.10)"; const D = 120;
  for (let yy = -D; yy < H + D; yy += D) for (let xx = -D; xx < W + D; xx += D) { x.beginPath(); x.moveTo(xx, yy - D / 2); x.lineTo(xx + D / 2, yy); x.lineTo(xx, yy + D / 2); x.lineTo(xx - D / 2, yy); x.closePath(); x.fill(); }
  x.strokeStyle = "rgba(251,243,220,.22)"; x.lineWidth = 2; x.setLineDash([10, 12]);
  for (let k = -H; k < W + H; k += D) { x.beginPath(); x.moveTo(k, 0); x.lineTo(k + H, H); x.stroke(); x.beginPath(); x.moveTo(k + H, 0); x.lineTo(k, H); x.stroke(); }
  x.setLineDash([]);
  // cream certificate with a brass double frame
  rr(60, 60, W - 120, H - 120, 34, paper, ink, 5);
  rr(80, 80, W - 160, H - 160, 22, null, gold, 4);
  rr(92, 92, W - 184, H - 184, 16, null, "rgba(22,41,31,.25)", 2);
  x.textAlign = "center"; x.textBaseline = "alphabetic";
  x.fillStyle = green; x.font = body(26, 800); spaced("Partee golf- og pilsklubb", W / 2, 168, 7);
  x.fillStyle = ink; fit(G.meta.name, 64, 820, px => serif(px, 800)); x.fillText(G.meta.name, W / 2, 246);
  x.font = body(28, 600); x.fillStyle = "#55604f"; x.fillText([G.meta.area, G.holes.length + " hull", new Date(G.meta.startedAt || G.meta.createdAt || Date.now()).toLocaleDateString("nb-NO", { day: "numeric", month: "long", year: "numeric" })].filter(Boolean).join(" · "), W / 2, 292);
  if (G.meta.jul) { // julemodus: a candy-cane ribbon in place of the brass rule, and a tree on each side of the club name
    x.save(); x.beginPath(); x.roundRect(300, 324, 480, 12, 6); x.clip();
    for (let k = 0; k < 40; k++) { x.fillStyle = ["#c8312f", cream, "#2f7a46", cream][k % 4]; x.beginPath(); x.moveTo(280 + k * 14, 336); x.lineTo(294 + k * 14, 336); x.lineTo(308 + k * 14, 324); x.lineTo(294 + k * 14, 324); x.closePath(); x.fill(); }
    x.restore(); x.lineWidth = 2; x.strokeStyle = ink; x.beginPath(); x.roundRect(300, 324, 480, 12, 6); x.stroke();
    x.font = emo(40); x.fillText("🎄", 170, 176); x.fillText("🎄", W - 170, 176);
  } else { x.strokeStyle = gold; x.lineWidth = 3; x.beginPath(); x.moveTo(300, 330); x.lineTo(780, 330); x.stroke(); }
  // winner medallion
  const win = top[0], tie = top[1] && Math.abs(top[1].total - top[0].total) < 1e-9;
  const cy = 500, R = 128;
  x.beginPath(); x.arc(W / 2, cy, R + 22, 0, Math.PI * 2); x.fillStyle = green; x.fill(); x.lineWidth = 5; x.strokeStyle = ink; x.stroke();
  x.beginPath(); x.arc(W / 2, cy, R + 10, 0, Math.PI * 2); x.lineWidth = 5; x.strokeStyle = gold; x.stroke();
  let drawn = false;
  if (win && !tie && win.tm.photo) {
    const im = new Image(); im.src = win.tm.photo;
    try { await im.decode(); x.save(); x.beginPath(); x.arc(W / 2, cy, R, 0, Math.PI * 2); x.clip(); const s = Math.max(2 * R / im.width, 2 * R / im.height); x.drawImage(im, W / 2 - im.width * s / 2, cy - im.height * s / 2, im.width * s, im.height * s); x.restore(); drawn = true; } catch {}
  }
  if (!drawn) { x.fillStyle = cream; x.beginPath(); x.arc(W / 2, cy, R, 0, Math.PI * 2); x.fill(); const co = top.filter(r => r.rank === 1), nT = tie ? Math.min(co.length, 3) : 1; // three sharing first all fit in the ring; more than that, a trophy
    x.font = emo(tie ? (co.length > 3 ? 130 : nT === 3 ? 70 : 96) : 130); x.fillText(win ? (tie ? (co.length > 3 ? "🏆" : co.map(r => r.tm.emoji).join("")) : win.tm.emoji) : "🏆", W / 2, cy + (tie ? (co.length > 3 ? 46 : nT === 3 ? 25 : 34) : 46)); }
  // The best team photo gets pinned to the certificate like a print, on the right of the medallion.
  const pI = (G.meta.awards || []).findIndex(a => /bilde/i.test(a.title)), pT = pI >= 0 ? G.byId[awardResult(G, pI).winner || "\u0000"] : null; // v438: no winner is "", and "" is the id of the no-team group
  if (pT?.photo && !(drawn && win.tm.id === pT.id)) { // not twice: the overall winner's photo already fills the medallion
    const im = new Image(); im.src = pT.photo;
    try { await im.decode();
      x.save(); x.translate(850, 470); x.rotate(.1);
      x.shadowColor = "rgba(0,0,0,.28)"; x.shadowBlur = 18; x.shadowOffsetY = 8; rr(-92, -104, 184, 222, 6, "#fffdf6"); x.shadowColor = "transparent";
      x.lineWidth = 2; x.strokeStyle = ink; x.beginPath(); x.roundRect(-92, -104, 184, 222, 6); x.stroke();
      x.save(); x.beginPath(); x.rect(-80, -92, 160, 160); x.clip(); const s2 = Math.max(160 / im.width, 160 / im.height); x.drawImage(im, -im.width * s2 / 2, -12 - im.height * s2 / 2, im.width * s2, im.height * s2); x.restore();
      x.fillStyle = ink; x.textAlign = "center"; x.font = body(13, 800); x.fillText("📸 " + clip(G.meta.awards[pI].title.toUpperCase(), 13, 11, 150, px => body(px, 800)), 0, 90);
      // Whose photo it is, under the label, so the print stands on its own when the image is shared.
      x.font = serif(19, 800); x.fillText(clip(pT.name, 19, 13, 160, px => serif(px, 800)), 0, 112);
      rr(-26, -118, 52, 22, 3, G.meta.jul ? "rgba(200,49,47,.85)" : "rgba(224,174,53,.85)"); // a strip of tape
      x.restore();
    } catch {}
    x.textAlign = "center";
  } else if (pT?.photo && drawn && win.tm.id === pT.id) {
    // The winner also took the photo award: a gold stamp on the medallion says so, like the one in the ceremony.
    x.save(); x.translate(W / 2 + R * .82, cy - R * .62); x.rotate(.21);
    x.shadowColor = "rgba(0,0,0,.25)"; x.shadowBlur = 12; x.shadowOffsetY = 5;
    x.beginPath(); x.arc(0, 0, 62, 0, Math.PI * 2); x.fillStyle = G.meta.jul ? "#cf4630" : "#e0ae35"; x.fill(); x.shadowColor = "transparent";
    x.setLineDash([7, 5]); x.lineWidth = 3; x.strokeStyle = ink; x.beginPath(); x.arc(0, 0, 54, 0, Math.PI * 2); x.stroke(); x.setLineDash([]);
    x.fillStyle = G.meta.jul ? cream : ink; x.textAlign = "center"; x.font = emo(30); x.fillText("📸", 0, -6);
    x.font = body(14, 800); x.fillText("Beste", 0, 18); x.fillText("lagbilde", 0, 35);
    x.restore(); x.textAlign = "center";
  }
  const badge = tie ? "Delt seier" : G.meta.jul ? "Kveldens julemester" : "Kveldens mester"; x.font = body(26, 800);
  const bw = Math.max(300, [...badge].reduce((a, ch) => a + x.measureText(ch).width + 4, -4) + 64); // room for the letters, whatever the font
  rr(W / 2 - bw / 2, cy + R - 6, bw, 58, 8, "#cf4630", ink, 4);
  x.fillStyle = cream; spaced(badge, W / 2, cy + R + 32, 4);
  x.fillStyle = ink; const wname = win ? (tie ? listNames(top.filter(r => r.rank === 1).map(r => r.tm.name)) : win.tm.name) : (rows[0]?.p.name || "");
  // A long winner's name goes on two lines instead of shrinking to nothing.
  let twoLine = false;
  if (fit(wname, 92, 820, px => serif(px, 800, true)) < 66 && wname.includes(" ")) {
    const ws = wname.split(" "); let best = 1, bd = 1e9;
    for (let k = 1; k < ws.length; k++) { const d = Math.abs(ws.slice(0, k).join(" ").length - ws.slice(k).join(" ").length); if (d < bd) { bd = d; best = k; } }
    const l1 = ws.slice(0, best).join(" "), l2 = ws.slice(best).join(" ");
    const sz = Math.min(fit(l1, 52, 820, px => serif(px, 800, true)), fit(l2, 52, 820, px => serif(px, 800, true)));
    x.font = serif(sz, 800, true); x.fillText(l1, W / 2, cy + R + 108); x.fillText(l2, W / 2, cy + R + 108 + sz + 4); twoLine = true;
  } else x.fillText(wname, W / 2, cy + R + 140);
  x.font = body(34, 700); x.fillStyle = green; x.fillText(win ? (fmtAvg(win.total) === "E" ? "Akkurat på par" : fmtAvg(win.total) + " mot par") : "", W / 2, cy + R + (twoLine ? 216 : 192));
  // standings as a scorecard
  let y = twoLine ? 928 : 910; // a two-line winner pushes the scorecard down a touch
  x.strokeStyle = ink; x.lineWidth = 3; x.beginPath(); x.moveTo(150, y - 52); x.lineTo(930, y - 52); x.stroke();
  // Four teams or more: the podium, then the wooden spoon for whoever came last.
  const lr = top.length >= 4 ? top[top.length - 1].rank : 0, spoonOn = lr > 3 && !tie;
  // A shared place is one line («Kari og Mia»), so nobody falls off the card when two tie for bronze. A shared win keeps a line per team.
  const groups = []; top.forEach(r => { const g = r.rank > 1 && groups.find(x => x.rank === r.rank); if (g) { g.names.push(r.tm.name); g.tm = { ...g.tm, name: listNames(g.names) }; g.emos.push(r.tm.emoji); } else groups.push({ ...r, tm: { ...r.tm }, emos: [r.tm.emoji], names: [r.tm.name] }); });
  const list = spoonOn ? [...groups.filter(g => g.rank <= 3).slice(0, 3), { ...top.find(r => r.rank === lr), spoon: true }] : groups.slice(0, 4);
  list.forEach((r, k) => {
    x.textAlign = "left"; x.fillStyle = ink;
    if (r.spoon) { x.font = emo(36); x.fillText("🥄", 156, y); } else { x.font = serif(40, 800, true); x.fillText(r.rank + ".", 160, y); if (r.emos?.length > 1) { x.font = body(13, 800); x.fillStyle = "#6b6a5c"; spaced("DELT", 178, y + 22, 2); x.fillStyle = ink; } }
    const nx = r.solo ? 226 : 282; // players have no team mascot, so the name moves in
    // v406: a shared place shows every team's mascot, small and overlapping, not just the first one
    if (!r.solo) { if (r.emos?.length > 1) { x.font = emo(26); r.emos.slice(0, 3).forEach((e, j) => x.fillText(e, 216 + j * 18, y - 8 + (j % 2) * 18)); } else { x.font = emo(38); x.fillText(r.tm.emoji, 222, y + 2); } }
    const nm = clip(r.tm.name, 38, 32, r.spoon ? 380 + 282 - nx : 520 + 282 - nx, px => serif(px, 700)); x.fillText(nm, nx, y);
    // v599: a team that won an award carries its mark on the list too (📸 next to the photo winner), so the picture tells the whole night
    if (!r.solo && !(r.emos?.length > 1) && (r.won?.length || r.duels)) { const ex = nx + x.measureText(nm).width + 14, ems = [...(r.won || [])].sort((a, b) => /bilde/i.test(b) - /bilde/i.test(a)).map(w => AWARD_EMO[w] || "⭐").concat(Array(r.duels || 0).fill("⚔️")) /* v610: duel wins too */.slice(0, 3); x.font = emo(28); if (ex + ems.length * 36 <= (r.spoon ? 750 : 830)) ems.forEach((e, j) => x.fillText(e, ex + j * 36, y - 2)); x.fillStyle = ink; }
    if (r.spoon) { x.font = body(20, 800); x.fillStyle = "#8a6d1f"; spaced("Treskjeen", 770, y - 4, 3); x.fillStyle = ink; }
    x.textAlign = "right"; x.font = serif(46, 800); x.fillStyle = r.total < 0 ? green : r.total > 0 ? "#c03a25" : ink; x.fillText(fmtAvg(r.total).replace("−", "-"), 920, y + 2);
    x.strokeStyle = "rgba(22,41,31,.25)"; x.lineWidth = 2; x.setLineDash([3, 7]); x.beginPath(); x.moveTo(150, y + 28); x.lineTo(930, y + 28); x.stroke(); x.setLineDash([]);
    y += twoLine ? 66 : 72;
  });
  x.textAlign = "center";
  // Award winners first (the voted ones count for strokes), then the evening's titles.
  const awT = (G.meta.awards || []).map((a, i) => ({ a, t: G.byId[awardResult(G, i).winner || "\u0000"] })).filter(o => o.t).sort((p, q) => /bilde/i.test(q.a.title) - /bilde/i.test(p.a.title));
  const T = [...awT.map(({ a, t }) => ({ e: AWARD_EMO[a.title] || "⭐", t: a.title, who: [{ name: (t.emoji ? t.emoji + " " : "") + t.name }] })), ...computeTitles(G, rows)].slice(0, 3);
  // Titles go under the scorecard as long as they clear the footer, also below a full four-line card.
  const fitT = Math.max(0, Math.min(T.length, Math.floor((H - 160 - (y + 14)) / 40) + 1));
  if (fitT) { x.font = body(28, 700); x.fillStyle = ink; T.slice(0, fitT).forEach((t, k) => { const ln = `${t.e} ${t.t}: ${listNames(t.who.map(p => p.name))}`; x.fillText(clip(ln, 28, 22, 800, px => body(px, 700)), W / 2, y + 14 + k * 40); }); }
  x.font = body(24, 700); x.fillStyle = "#55604f"; spaced((IN_CLAUDE ? "Laget med Partee" : (NATIVE ? WEB_URL.replace(/^https?:\/\//, "") : location.host + location.pathname).replace(/\/$/, "")), W / 2, H - 108, 3);
  return c;
}
const slugName = n => ("partee-" + String(n || "resultat").toLowerCase().replace(/æ/g, "ae").replace(/ø/g, "o").replace(/å/g, "a").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")).slice(0, 60);
// The same result as plain text, for a group chat that would rather read than open a picture.
// v603: the night's duels on the board while the round is on: who is up against whom, where, and how it stands.
function duelStrip(G) {
  const ds = G.mode === "teams" && G.status === "live" ? (G.duels || []) : []; if (!ds.length) return "";
  const me = myTeamId(G.gid), f = v => v == null ? "–" : fmtSips(v);
  return `<div class="lbl-row"><strong>Dueller</strong><span>Vinneren får −${DUEL_BONUS}</span></div>
  <section class="sheet duellist">${ds.map((d, k) => { const r = duelResult(G, d), a = G.byId[d.from], b = G.byId[d.to], h = G.holes[d.hole], w = G.byId[r.winner];
    const st = r.settled ? (w ? `${esc(w.name)} vant` : "Uavgjort") : r.a == null && r.b == null ? "Ikke spilt ennå" : "Pågår";
    return `<div class="dlrow${r.settled ? " done" : " open"}${d.from === me || d.to === me ? " mine" : ""}" style="--k:${k}"><span class="dlteam${r.winner === d.from ? " w" : ""}"><i aria-hidden="true">${esc(a.emoji)}</i><b>${esc(a.name)}</b><small>${f(r.a)}</small></span><span class="dlmid"><span aria-hidden="true">⚔️</span><small>${esc(h.name)}</small></span><span class="dlteam r${r.winner === d.to ? " w" : ""}"><i aria-hidden="true">${esc(b.emoji)}</i><b>${esc(b.name)}</b><small>${f(r.b)}</small></span><span class="dlst">${st}</span></div>`; }).join("")}</section>`;
}
function resultText(G) {
  const { rows, teamRows } = standings(G), med = k => ["🥇", "🥈", "🥉"][k - 1] || `${k}.`;
  const lines = [`${G.meta.jul ? "🎄" : "⛳"} ${G.meta.name}${G.meta.area ? " · " + G.meta.area : ""}`, ""];
  const on = podium(G), solo = on[0]?.solo;
  // The wooden spoon rides on the last line instead of repeating the name below.
  const lr = on.length >= 4 ? on[on.length - 1].rank : 0, spoon = lr > 3 && !(on[1] && Math.abs(on[1].total - on[0].total) < 1e-9);
  on.forEach(r => lines.push((solo ? `${med(r.rank)} ${r.tm.name}  ${fmtPar(r.total)} (${r.strokes} slurker)` : `${med(r.rank)} ${r.tm.emoji} ${r.tm.name}  ${fmtAvg(r.total)}`) + (on.filter(x => x.rank === r.rank).length > 1 ? "  (delt)" : "") + (spoon && r.rank === lr ? "  🥄 Treskjeen" : "")));
  const T = computeTitles(G, rows);
  const won = (G.meta.awards || []).map((a, i) => ({ a, w: awardResult(G, i).winner })).filter(x => x.w && G.byId[x.w]).sort((x, y) => /bilde/i.test(y.a.title) - /bilde/i.test(x.a.title));
  if (!solo && on.length) lines.push(won.some(x => x.a.bonus) || (G.duels || []).some(d => duelResult(G, d).winner) ? "(snitt mot par per spiller, med slagene fra kåringer og dueller trukket fra)" : "(snitt mot par per spiller)");
  if (won.length) { lines.push("", "Kåringer:"); won.forEach(({ a, w }) => lines.push(`${AWARD_EMO[a.title] || "⭐"} ${a.title}: ${G.byId[w].emoji} ${G.byId[w].name}${a.bonus ? ` (−${a.bonus} slag)` : ""}`)); }
  const du = (G.duels || []).map(d => ({ d, r: duelResult(G, d) })).filter(x => x.r.settled); // v600
  if (du.length) { lines.push("", "Dueller:"); du.forEach(({ d, r }) => { const a = G.byId[d.from], b = G.byId[d.to], h = G.holes[d.hole]; lines.push(r.winner ? `⚔️ ${G.byId[r.winner].name} slo ${(r.winner === d.from ? b : a).name} på ${h.name} (−${DUEL_BONUS})` : `⚔️ ${a.name} og ${b.name} spilte likt på ${h.name}`); }); }
  if (T.length) { lines.push("", "Kveldens titler:"); T.forEach(x => lines.push(`${x.e} ${x.t}: ${listNames(x.who.map(p => p.name))}`)); }
  const vs = vsItems(G);
  if (vs.length) { lines.push("", "Mot forrige runde:"); vs.forEach(x => lines.push(`${x.label}: ${vsWord(x).replace(/^[▲▼] /, "")}`)); }
  if (routeShareable(G)) lines.push("", `Spill samme rute og prøv å slå oss: ${routeLink(G)}`);
  lines.push("", IN_CLAUDE ? "Spilt med Partee" : `Spilt med Partee · ${NATIVE ? WEB_URL : location.origin + location.pathname}`);
  return lines.join("\n");
}
async function shareText(G) {
  track("del_resultat_tekst");
  const text = resultText(G);
  if (navigator.share && !IN_CLAUDE) { try { await navigator.share({ text }); return; } catch (e) { if (e?.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(text); toast("Resultatet er kopiert. Lim det inn i gruppechatten.", "📋"); return true; }
  catch { openSheet(`<div class="shead"><span class="aemo">📋</span><div><h3>Resultatet som tekst</h3><p class="small muted">Merk teksten og kopier den</p></div></div><textarea class="resulttext" readonly rows="10">${esc(text)}</textarea>`, el => el.querySelector("textarea").select()); }
}
async function shareResult(G) {
  track("del_resultat_bilde");
  try {
    const c = await resultCanvas(G);
    toastHide();
    const blob = await new Promise(r => c.toBlob(r, "image/png"));
    const file = new File([blob], "partee-resultat.png", { type: "image/png" });
    if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], title: G.meta.name, text: "Resultatet fra pubgolfen 🏆" }); return; } catch (e) { if (e?.name === "AbortError") return; } }
    const url = URL.createObjectURL(blob);
    // Inside Claude a plain download link does nothing; the page has to ask the viewer through the downloads capability.
    const dl = IN_CLAUDE ? await window.claude.use("downloads").catch(() => null) : null;
    openSheet(`<div class="shead"><span class="aemo">📸</span><div><h3>Resultatet</h3><p class="small muted">${(IN_CLAUDE && !dl) || IN_APP || NATIVE ? "Trykk lenge på bildet for å lagre det" : "Lagre bildet og del det i gruppechatten"}</p></div></div><img class="resultimg printin" src="${url}" alt="Resultatet som bilde">${dl ? `<button class="primary" id="savepng">Lagre bildet</button>` : IN_CLAUDE || IN_APP || NATIVE ? "" : `<a class="btn soft" id="dlpng" href="${url}" download="${slugName(G.meta.name)}.png">Last ned bildet</a>`}`, el => {
      el.querySelector("#dlpng")?.addEventListener("click", e => { const a = e.currentTarget; buzz(30); setTimeout(() => { a.textContent = "Lastet ned ✓"; a.classList.add("done"); toast("Bildet ligger i nedlastingene", "📸"); }, 150); });
      el.querySelector("#savepng")?.addEventListener("click", async e => {
        const btn = e.currentTarget; btn.disabled = true;
        try { await dl.save({ filename: slugName(G.meta.name) + ".png", data: blob }); btn.textContent = "Lagret ✓"; }
        catch (err) { btn.disabled = false; if (err?.code === "declined") return; if (err?.code === "rate_limited") return toast("Vent litt og prøv igjen", "⏳"); btn.remove(); toast("Lagring går ikke her. Trykk lenge på bildet i stedet.", "📸"); }
      });
    });
  } catch { toast("Fikk ikke laget bildet", "😬"); }
}

/* ---------- route ---------- */
function levelPath(G) {
  const holes = G.holes, teams = G.mode === "teams";
  const done = k => teams ? G.teams.length && G.teams.every(t => t.done || t.hole > k) : G.players.length && G.players.every(p => Number.isFinite(p.scores[k]));
  const cur = teams ? Math.min(G.byId[myTeamId(G.gid)]?.hole ?? -1, holes.length - 1) : G.meta.current;
  const myTm = teams ? G.byId[myTeamId(G.gid)] : null, onWay = !!myTm && cur > 0 && myTm.players.every(p => !Number.isFinite(p.scores[cur]));
  const at = k => teams ? G.teams.filter(t => !t.done && Math.min(t.hole, holes.length - 1) === k) : [];
  const fin = teams ? G.teams.filter(t => t.done) : []; // v590: teams that are home wait at the flag
  // v547: the holes your team has played carry how it went (the team's average against par), and the best one gets a star.
  const res = holes.map((h, k) => { if (!myTm || !(myTm.done || k < myTm.hole)) return null; const v = myTm.players.filter(p => Number.isFinite(p.scores[k])).map(p => holeTotal(p, k) - h.par); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; });
  const got = res.filter(v => v !== null), best = got.length >= 2 && Math.min(...got) < Math.max(...got) ? Math.min(...got) : null;
  const resTag = k => res[k] === null ? "" : `<span class="myres ${parClass(res[k])}${best !== null && Math.abs(res[k] - best) < 1e-9 ? " best" : ""}">${best !== null && Math.abs(res[k] - best) < 1e-9 ? `<i aria-hidden="true">★</i>` : ""}Dere: ${fmtAvg(res[k])}</span>`;
  const resWords = k => res[k] === null ? "" : `, dere fikk ${parWords(res[k])}${best !== null && Math.abs(res[k] - best) < 1e-9 ? ", kveldens beste hull" : ""}`;
  const eta = mapEta(G, myTm), etaTag = k => eta && k > cur && !done(k) ? `<span class="etatag">ca. ${hhmm(eta.at(k))}</span>` : "";
  return `<div class="pathwrap"><div class="path" data-cur="${cur}" data-gid="${esc(G.gid)}">${holes.map((h, k) => `<div class="lvl ${done(k) ? "done" : k === cur ? "now" : ""}${swapAge(k) < 1200 ? ` swapped" style="--sw:-${swapAge(k)}ms` : ""}">
    <button class="node" data-lvl="${k}" aria-label="Hull ${k + 1}: ${esc(h.name)}, ${esc(h.drink)}, par ${h.par}${h.ute ? ", har uteservering" : ""}${h.was && h.was !== h.name ? `, byttet fra ${esc(h.was)}` : ""}${done(k) ? ", ferdig" : ""}${resWords(k)}${k === cur && !done(k) && teams ? (onWay ? ", dere er på vei hit" : ", dere er her") : ""}${eta && k > cur && !done(k) ? `, dere er der ca. ${hhmm(eta.at(k))}` : ""}${(o => o.length ? `, her nå: ${o.map(t => esc(t.name)).join(", ")}` : "")(at(k).filter(t => t !== myTm))}">${k + 1}${done(k) ? `<span class="ck">✓</span>` : ""}
      ${at(k).length ? `<span class="here">${at(k).slice(0, 4).map(t => `<i>${esc(t.emoji)}</i>`).join("")}</span>` : ""}</button>
    <div class="cap" aria-hidden="true">${k === cur && !done(k) ? `<em class="youtag">${teams ? (onWay ? "På vei hit" : "Dere er her") : "Nå"}</em>` : ""}<strong${longWord(h.name) >= 13 ? ` class="longname"` : ""}>${esc(h.name)}</strong><span>${esc(h.drink)} · par ${h.par}${h.ute ? ` <i class="lvute" title="Uteservering">☀️</i>` : ""}</span>${swapNote(h)}${resTag(k)}${etaTag(k)}</div></div>`).join("")}<div class="flagend${fin.length ? " hasfin" : ""}" aria-hidden="true"><span>${JUL ? "🎄" : "⛳"}</span>${fin.length ? `<span class="here fin">${fin.slice(0, 4).map(t => `<i>${esc(t.emoji)}</i>`).join("")}${fin.length > 4 ? `<i class="more">+${fin.length - 4}</i>` : ""}</span>` : ""}${eta ? `<b class="etaend">I mål ca. ${hhmm(eta.at(holes.length))}</b>` : ""}</div></div>${eta ? `<p class="etanote">${eta.own ? `Klokkeslettene bygger på farten deres så langt, ca. ${eta.min} min per bar.` : `Klokkeslettene regner med ca. ${eta.min} min per bar. De blir mer presise etter hvert hull.`}</p>` : ""}</div>`;
}
// v587: once the first team is in, the board says how many are home and who is last out, with a dot per team.
function goalLine(G) {
  if (G.mode !== "teams" || G.status !== "live") return "";
  const ts = G.teams.filter(t => t.players.length), n = ts.length, dn = ts.filter(t => t.done);
  if (n < 2 || !dn.length || dn.length === n) return "";
  const out = ts.filter(t => !t.done), last = out.reduce((a, t) => (+t.hole || 0) < (+a.hole || 0) ? t : a, out[0]);
  const h = Math.min(+last.hole || 0, G.holes.length - 1) + 1, me = last.id === myTeamId(G.gid);
  const order = [...dn, ...out.sort((a, b) => (+b.hole || 0) - (+a.hole || 0))];
  return `<p class="goalline"><span class="gldots" aria-hidden="true">${order.map((t, k) => `<i class="${t.done ? "in" : ""}" style="--k:${k}">${t.done ? esc(t.emoji) : ""}</i>`).join("")}</span><span>${dn.length} av ${n} lag er i mål. ${out.length === 1 ? (me ? `Bare dere igjen, på hull ${h}.` : `Bare ${esc(last.emoji)} ${esc(last.name)} igjen, på hull ${h}.`) : me ? `Dere er sist ute, på hull ${h}.` : `Sist ute er ${esc(last.emoji)} ${esc(last.name)}, på hull ${h}.`}</span></p>`;
}
// v568: when the team will reach each bar left, and the finish, from its own pace (or 20 minutes a bar until one hole is done).
function mapEta(G, tm) {
  if (!tm || tm.done || G.status !== "live") return null;
  const n = G.holes.length, h = Math.min(tm.hole, n - 1), spent = Object.values(tm.times || {}).filter(v => v > 60000 && v < 3 * 3600e3);
  const own = spent.length >= 1, per = own ? spent.reduce((a, v) => a + v, 0) / spent.length : 20 * 60000;
  const inHole = Math.max(0, Date.now() - holeStart(G, tm)), base = Date.now() - Math.min(inHole, per);
  // Rounded to five minutes: a map that says 21:43 promises more than anyone can keep.
  const r5 = t => Math.round(t / 300000) * 300000;
  return { own, min: Math.round(per / 60000), at: k => r5(base + (k - h) * per) };
}
const routeSeen = {}; // per game: the last hole this phone saw on the map, so a newly walked leg can draw itself in
function drawTrail() { // a dotted trail through the level nodes, like a game map
  const path = app.querySelector(".path"); if (!path) return;
  path.querySelector("svg.trail")?.remove();
  const box = { width: path.offsetWidth, height: path.offsetHeight };
  const pts = [...path.querySelectorAll(".node")].map(n => [n.parentElement.offsetLeft + n.offsetLeft + n.offsetWidth / 2, n.parentElement.offsetTop + n.offsetTop + n.offsetHeight / 2]);
  const fl = path.querySelector(".flagend span");
  if (fl) pts.push([fl.parentElement.offsetLeft + fl.offsetLeft + fl.offsetWidth / 2, fl.parentElement.offsetTop + fl.offsetTop + fl.offsetHeight * .7]);
  if (pts.length < 2) return;
  // Walked stretches are a solid green line, the stretch to the next bar marches, the rest stays dotted.
  const cur = +path.dataset.cur;
  const seg = k => { const [x0, y0] = pts[k - 1], [x1, y1] = pts[k], my = (y0 + y1) / 2; return `M${x0} ${y0} C${x0} ${my} ${x1} ${my} ${x1} ${y1}`; };
  const gid = path.dataset.gid, seen = routeSeen[gid];
  if (seen !== undefined && cur > seen) view.trailAt = { gid, k: cur, at: Date.now() };
  routeSeen[gid] = cur;
  const ta = view.trailAt, el = ta && ta.gid === gid && ta.k === cur ? Date.now() - ta.at : 1e9, anim = el < 1600;
  const segs = []; for (let k = 1; k < pts.length; k++) segs.push(`<path class="${k <= cur ? "walked" : k === cur + 1 ? "nextleg" : ""}${anim && k === cur ? " drawin" : ""}"${anim && k === cur ? ` pathLength="1" style="animation-delay:-${el}ms"` : ""} d="${seg(k)}"/>`);
  if (anim) { const lv = path.querySelectorAll(".lvl")[cur]; if (lv) { lv.classList.add("arrive"); lv.style.setProperty("--ar", `-${el}ms`); } }
  path.insertAdjacentHTML("afterbegin", `<svg class="trail" width="${box.width}" height="${box.height}" aria-hidden="true">${segs.join("")}</svg>`);
}
// Mid-round: how much is left of the night, and the way there from where you stand.
// v498: mid-round the three numbers on top tell the evening so far (holes done, km walked, time out) instead of repeating
// the route plan, which the card under them already counts down.
function liveStats(G) {
  const n = G.holes.length, tm = G.mode === "teams" ? G.byId[myTeamId(G.gid)] : null;
  const at = Math.min(tm ? tm.hole : G.meta.current || 0, n - 1), walking = !!tm && at > 0 && tm.players.every(p => !Number.isFinite(p.scores[at]));
  const done = at, walked = G.holes.slice(0, walking ? at : at + 1).filter(hasPos).length >= 2 ? routeKm(G.holes.slice(0, walking ? at : at + 1)) : 0;
  // v527: with no map positions there is no distance to show; a dash read as broken, so the night's sips stand in.
  const mapped = G.holes.filter(hasPos).length >= 2, sips = (tm ? tm.players : G.players).reduce((a, p) => a + Object.values(p.scores || {}).reduce((x, v) => x + (Number.isFinite(+v) ? +v : 0), 0), 0);
  const mins = Math.max(0, Math.round((Date.now() - (G.meta.startedAt || Date.now())) / 60000)), out = mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} t ${String(mins % 60).padStart(2, "0")}`;
  return `<div class="statrow live"><div class="stat"><b>${done}<small>/${n}</small></b><span>hull spilt</span></div>${mapped ? `<div class="stat"><b data-nk="r:km">${fmtKm(walked)}</b><span>gått</span></div>` : `<div class="stat"><b data-nk="r:sips">${sips}</b><span>${sips === 1 ? "slurk" : "slurker"}</span></div>`}<div class="stat"><b>${out}</b><span>ute</span></div></div>`;
}
function routeLeft(G) {
  if (G.status !== "live") return "";
  const n = G.holes.length, tm = G.mode === "teams" ? G.byId[myTeamId(G.gid)] : null;
  if (G.mode === "teams" && (!tm || tm.done)) return "";
  const at = Math.min(tm ? tm.hole : G.meta.current || 0, n - 1);
  // A team between bars hasn't reached hole «at» yet: the walk starts at the last bar, and that walk is what «Gå dit» is for.
  const walking = !!tm && at > 0 && tm.players.every(p => !Number.isFinite(p.scores[at]));
  const rest = G.holes.slice(walking ? at - 1 : at), left = walking ? n - at : n - at - 1;
  const d = rest.filter(hasPos).length >= 2 ? routeKm(rest) : 0;
  return `<section class="leftbar"><div class="lbtxt"><span class="label">${tm ? (walking ? "Dere er på vei til" : "Dere er på") : "Gjengen er på"} hull ${at + 1} av ${n}</span>
      <strong>${left ? `${left} ${left === 1 ? "bar" : "barer"} igjen${d ? ` · ca. ${fmtKm(d)} å gå` : ""}` : "Siste hull!"}</strong></div>
    <div class="lbmeter" role="progressbar" aria-valuemin="0" aria-valuemax="${n}" aria-valuenow="${at}" aria-label="Hull spilt"><i style="width:${Math.round(at / n * 100)}%"></i>${n > 1 ? Array.from({ length: n }, (_, k) => `<b class="lbtick${k + 1 <= at ? " done" : k === at ? " next" : ""}${k === n - 1 ? " fin" : ""}" style="left:${Math.round((k + 1) / n * 100)}%"></b>`).join("") : ""}${walking ? `<span class="lbwalker" aria-hidden="true" style="left:${Math.round(at / n * 100)}%">🚶</span>` : ""}</div>
    ${left ? `<p class="lbnext">Neste: <b>${esc(rest[1].name)}</b>${hasPos(rest[0]) && hasPos(rest[1]) ? (leg => ` <span class="lbleg">🚶 ${fmtKm(leg)} · ca. ${walkMin(leg)} min</span>`)(km(rest[0], rest[1])) : ` <span class="lbleg lbdrink">${esc(rest[1].drink || "")}${rest[1].drink ? " · " : ""}par ${rest[1].par}</span>`}</p><div class="row lbbtns"><a class="btn soft tiny" target="_blank" rel="noopener" href="${esc(mapsRoute(rest.slice(0, 2)))}">Gå dit ↗</a>${rest.length > 2 ? `<a class="btn ghost tiny" target="_blank" rel="noopener" href="${esc(mapsRoute(rest))}">Hele resten ↗</a>` : ""}</div>` : ""}</section>`;
}
// «På vei til» while nobody on the team has a score on the hole yet, otherwise how long they've sat at the bar.
function whereLine(G, t, k) {
  const bar = esc(G.holes[k]?.name || ""), walking = k > 0 && t.players.length && t.players.every(p => !Number.isFinite(p.scores[k]));
  const m = Math.floor((Date.now() - holeStart(G, t)) / 60000), since = holeStart(G, t) && m >= 1 && m < 240 ? ` · ${m < 60 ? m + " min" : `${Math.floor(m / 60)} t${m % 60 ? " " + (m % 60) + " min" : ""}`}` : ""; // v577: 80 min reads as «1 t 20 min»
  // Other phones can't see «Vi er fremme»: after 12 minutes on the way a team is most likely at the bar, so drop «På vei til».
  // v448: this phone knows whether its own team tapped «Vi er fremme», so the own row never guesses.
  if (walking && t.id === myTeamId(G.gid)) return view.arrived === `${t.id}:${k}` ? `${bar}${since}` : `<i class="wway">På vei til</i> ${bar}${since}`;
  return walking ? (since && m >= 12 ? `${bar}${since}` : `<i class="wway">På vei til</i> ${bar}${since}`) : `${bar}${since}`;
}
// Where everyone is right now, in words: the map nodes only carry small mascots.
function whereTeams(G) {
  if (G.mode !== "teams" || G.status !== "live" || G.teams.length < 2) return "";
  const n = G.holes.length, mine = myTeamId(G.gid);
  const ts = [...G.teams].sort((a, b) => (b.done - a.done) || (b.hole - a.hole) || a.k - b.k);
  return `<div class="lbl-row"><strong>Hvor lagene er</strong><span>Akkurat nå</span></div>
  <section class="sheet where">${ts.map(t => { const k = Math.min(t.hole, n - 1);
    return `<div class="wrow ${t.id === mine ? "me" : ""}" style="--nc:${tint(t.k)}"><span class="wemo" aria-hidden="true">${esc(t.emoji)}</span><span class="wname"><strong><span class="wn">${esc(t.name)}</span>${t.id === mine ? "<em>dere</em>" : ""}</strong><span>${t.done ? "I mål 🏁" : whereLine(G, t, k)}</span></span><span class="whole">${t.done ? "✓" : `<small>Hull</small>${k + 1}`}</span></div>`; }).join("")}</section>`;
}
function barSheet(G, k) {
  const h = G.holes[k]; if (!h) return; buzz(8);
  const here = G.teams.filter(t => t.players.length && !t.done && Math.min(t.hole, G.holes.length - 1) === k);
  openSheet(`<div class="shead"><span class="aemo holeno sm"><b>${k + 1}</b></span><div><h3>${esc(h.name)}</h3><p class="small muted">Hull ${k + 1} av ${G.holes.length}</p></div></div>
    <p class="bardrink">${PINT}<b>${esc(h.drink)}</b><span class="chip">par ${h.par}</span></p>
    ${h.challenge?.text ? `<p class="teenext"><span>${h.challenge.type === "vei" ? "🚶" : "🎯"}</span><span>${h.challenge.type === "vei" ? "På veien videre" : "Ved baren"}: <b>${esc(h.challenge.text)}</b></span></p>` : ""}
    <p class="small">${here.length ? `Her nå: ${here.map(t => `${esc(t.emoji)} ${esc(t.name)}`).join(", ")}` : "Ingen lag her akkurat nå."}</p>
    <a class="btn soft" target="_blank" rel="noopener" href="${esc(mapsSearch(h))}">Vis vei ↗</a>`, () => {});
}
function tabRoute(G) {
  const holes = G.holes;
  return `<section class="hero"><h1>Banen <span class="hl sky">i kveld.</span></h1></section>
  ${G.status === "live" ? routeBoard(G, false) : ""}
  ${(left => `${holes.length > 1 ? (left ? liveStats(G) : statRow(holes, true)) : ""}${left}`)(routeLeft(G))}
  ${whereTeams(G)}
  ${levelPath(G)}
  ${canEditRoute(G) ? `<button class="soft" id="editroute">${view.editRoute ? "Ferdig med å endre" : "Endre ruta"}</button>` : ""}
  ${view.editRoute && canEditRoute(G) ? `${G.mode === "teams" ? `<p class="small muted">Endringer gjelder alle lagene. Ikke flytt hull som noen lag allerede har spilt.</p>` : ""}${holeEditor(holes, "r", G.mode === "ref" ? G.meta.current : -1)}
  ${G.mode === "ref" ? `<section class="sheet"><label class="field small">Hullet dere er på nå
      <select id="in-cur">${holes.map((h, i) => `<option value="${i}" ${i === G.meta.current ? "selected" : ""}>${i + 1}. ${esc(h.name)}</option>`).join("")}</select></label>
  </section>` : ""}` : ""}`;
}
// With teams on their own phones, only the host changes the route for everyone; with a single referee, whoever holds the phone may.
const canEditRoute = G => G.mode !== "teams" || G.meta.host === DEV;
function bindRoute(G) {
  tickNums();
  const er = document.getElementById("editroute"); if (er) er.onclick = () => { view.editRoute = !view.editRoute; buzz(); rerender(); };
  app.querySelectorAll("[data-lvl]").forEach(b => b.onclick = () => {
    const k = +b.dataset.lvl, me = G.mode === "teams" ? G.byId[myTeamId(G.gid)] : null;
    // A bar the team has not reached (or any bar, for someone just watching) opens as a card: what waits there and who is there now.
    if (G.mode === "teams" && (!me || k > me.hole)) return barSheet(G, k);
    if (G.mode === "teams") { view.thole = k; view.reviewing = true; view.tab = "team"; }
    else { view.rhole = k; view.tab = "ref"; }
    buzz(); rerender(); window.scrollTo(0, 0); animateIn();
  });
  // v401: the bar name beside each circle is part of the tap target too; a thumb aims at the words as often as the circle
  app.querySelectorAll(".lvl .cap").forEach(c => c.onclick = () => c.parentElement.querySelector("[data-lvl]")?.click());
  requestAnimationFrame(drawTrail);
  if (!view.editRoute || !canEditRoute(G)) return;
  bindHoleEditor(G.holes, "r", hs => { put(G.gid, "", { ...G.meta, holes: hs, current: Math.min(G.meta.current || 0, Math.max(0, hs.length - 1)) }); refresh(); });
  document.getElementById("in-cur")?.addEventListener("change", e => { put(G.gid, "", { ...G.meta, current: +e.target.value }); refresh(); });
}

/* ---------- team list (team games) ---------- */
// Mid-round the card says what matters now: the place on the board and whether the team is in the photo award.
function teamTag(G, t, me) {
  const r = standings(G).teamRows.find(x => x.tm.id === t.id), started = r && (r.started || r.bonus);
  const place = started ? placeText(standings(G).teamRows, r) : "Ikke i gang";
  const mine = me && me.id === t.id;
  // Short enough for one line at 360 px, even next to the host's remove button.
  // The team ahead in the photo vote gets a gold «leder» instead of the plain «bilde», so the race shows here too.
  const pi = (G.meta.awards || []).findIndex(a => /bilde/i.test(a.title)), lead = t.photo && pi >= 0 && awardResult(G, pi).winner === t.id;
  // v477: the photo itself is on the card already, so only the leader in the vote gets a word for it
  const pic = lead ? `&nbsp;· <span class="nw"><span class="mpic lead" title="Leder «${esc(G.meta.awards[pi].title)}»">🏆 bilde</span></span>` : "";
  return `${place}${mine ? `&nbsp;· <span class="nw">dere</span>` : ""}${pic}`;
}
// v499: each card says its place, so the list runs in that order: 1. plass first, ties in the order they joined.
function teamsByPlace(G) {
  if (G.status === "lobby") return G.teams;
  const rank = new Map(standings(G).teamRows.map(r => [r.tm.id, r.started || r.bonus ? r.rank : 1e3]));
  return G.teams.map((t, k) => [t, k]).sort((a, b) => (rank.get(a[0].id) ?? 1e3) - (rank.get(b[0].id) ?? 1e3) || a[1] - b[1]).map(x => x[0]);
}
function tabTeams(G) {
  const me = G.byId[myTeamId(G.gid)], host = G.meta.host === DEV;
  return `<section class="hero"><h1>Lagene <span class="hl coral">i kveld</span></h1><p class="muted">Kommer det flere? Gi dem koden, så kan de bli med midt i runden også.</p></section>
    ${ticket(G, { qrOpen: !!view.qr })}
    ${me ? myTeamCard(G, me) : ""}
    <div class="lbl-row"><strong>${G.teams.length} lag</strong><span>${G.players.length} spillere</span></div>
    ${picCount(G, me)}
    <div class="lteams" role="list">${teamsByPlace(G).map(t => lobbyTeam(G, t, me, host, true)).join("")}</div>
    ${!me ? `<button class="soft" data-go="team">Bli med som lag</button>` : ""}
    <button class="soft" data-rules><span aria-hidden="true">📜</span> Reglene</button>`;
}
function bindTeams(G) {
  bindTicket(G); bindMyTeam(G, G.byId[myTeamId(G.gid)]); bindTeamRemove(G);
  // v560: during the round a tap on a team card opens the team: who plays, how far each has come and how each stands. The photo on the card still opens the photo.
  // The team name is the button (for keyboard and screen reader); a tap anywhere else on the card that isn't the photo or another button does the same.
  const openTeam = (el, id) => { if (el.classList.contains("lift")) return; buzz(8);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return teamSheet(data.G || G, id);
    el.classList.add("lift"); setTimeout(() => { el.classList.remove("lift"); teamSheet(data.G || G, id); }, 170); };
  app.querySelectorAll(".lteam.tap").forEach(el => el.onclick = e => { const b = e.target.closest("button,[data-tpic],a"); if (b && !b.dataset.tsheet) return; openTeam(el, el.dataset.lt); });
  // A team photo on a card opens it, with the vote button, same sheet as on the board.
  app.querySelectorAll("[data-tpic]").forEach(el => { const open = e => { if (e.target.closest("button") || e.target.closest("[data-tpic]") !== el) return; if (el.classList.contains("lift")) return; buzz(8);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return teamPicSheet(G, el.dataset.tpic);
    el.classList.add("lift"); setTimeout(() => { el.classList.remove("lift"); teamPicSheet(data.G || G, el.dataset.tpic); }, 170); };
    el.onclick = open; el.onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(e); } }; });
  app.querySelector("[data-rules]")?.addEventListener("click", rulesSheet);
  app.querySelectorAll("[data-go]").forEach(b => b.onclick = () => { view.tab = b.dataset.go; rerender(); window.scrollTo(0, 0); animateIn(); goTo(b.dataset.to); });
}

/* ---------- players (referee games) ---------- */
const mateAge = id => view.mateIn?.id === id ? Date.now() - view.mateIn.at : 1e9;
function tabPlayers(G) {
  const teams = G.teams.filter(t => t.id !== "").map(t => t.name);
  return `<section class="hero"><h1>Lag og <span class="hl coral">spillere</span></h1>
    <p class="muted">Dommeren fører for alle. Samme lagnavn betyr samme lag.</p></section>
  ${G.players.length ? `<div class="teams">${G.teams.map(t => `
    <section class="teamcard" style="--nc:${tint(t.k)}">
      <div class="teamhead"><span class="badge">${esc(t.emoji)}</span><strong>${esc(t.name)}</strong><span class="chip pcount">${t.players.length} ${t.players.length === 1 ? "spiller" : "spillere"}</span></div>
      <div class="namechips">${t.players.map(p => `<button class="pen${mateAge(p.id) < 600 ? ` matein" style="--mi:-${mateAge(p.id)}ms` : ""}" data-del="${esc(p.id)}" aria-label="Fjern ${esc(p.name)}">${esc(p.name)} <span aria-hidden="true">✕</span></button>`).join("")}</div>
    </section>`).join("")}</div>` : `<section class="emptycard"><span class="big">🙋</span><div><h3>Ingen spillere ennå</h3><p class="small">Legg til alle som er med.</p></div></section>`}
  <div class="lbl-row"><strong>Legg til spiller</strong><span></span></div>
  <section class="sheet">
    <form class="stack" id="addp">
      <div class="row" style="flex-wrap:nowrap"><input id="in-pname" placeholder="Navn" aria-label="Navn" required maxlength="30">
        <input id="in-pteam" placeholder="Lag" aria-label="Lagnavn" list="teamlist" style="max-width:46%" maxlength="24"></div>
      <datalist id="teamlist">${teams.map(t => `<option value="${esc(t)}">`).join("")}</datalist>
      <button class="soft" type="submit">Legg til spiller</button>
    </form>
  </section>
  ${backend.live ? `<div class="lbl-row"><strong>Del tavla</strong><span>Alle kan følge med live</span></div>${ticket(G, { qrOpen: !!view.qr })}` : ""}
  <button class="soft" data-rules><span aria-hidden="true">📜</span> Reglene</button>`;
}
function bindPlayers(G) {
  if (backend.live) bindTicket(G);
  // v493: with players in, the way on is one button, not a guess at the «Dommer» tab (Apple's reviewer tries the app alone).
  if (G.players.length && !readOnly && !standings(G).finished) {
    const started = G.players.some(p => Object.keys(p.scores || {}).length), h = G.holes[Math.min(G.meta.current || 0, G.holes.length - 1)];
    setCta(`<button class="primary full" id="toref">${started ? "Tilbake til føringen" : `Start på hull 1${h ? ": " + esc(h.name) : ""}`}</button>`, true);
    document.getElementById("toref").onclick = () => { buzz(); view.tab = "ref"; rerender(); window.scrollTo(0, 0); slideIn(-1); };
  }
  app.querySelector("[data-rules]")?.addEventListener("click", rulesSheet);
  app.querySelectorAll("[data-del]").forEach(b => {
    b.onclick = () => {
      const pl = G.players.find(p => p.id === b.dataset.del);
      if (!b.dataset.armed && pl && scoredCount(pl)) toast(`${pl.name} har slurker på ${scoredCount(pl)} hull. De teller ikke lenger om ${pl.name} fjernes.`, "⚠️");
      if (!b.dataset.armed) { const was = b.innerHTML; b.dataset.armed = 1; b.classList.add("on"); b.textContent = `Fjerne ${pl?.name || ""}?`; setTimeout(() => { if (b.isConnected && b.dataset.armed) { delete b.dataset.armed; b.classList.remove("on"); b.innerHTML = was; } }, 3000); return; }
      remove(G.gid, "players/" + b.dataset.del); refresh();
    };
  });
  document.getElementById("addp").onsubmit = e => {
    e.preventDefault();
    const name = document.getElementById("in-pname").value.trim().slice(0, 30); if (!name) return;
    const pid = uid(8); view.mateIn = { id: pid, at: Date.now() };
    if (put(G.gid, "players/" + pid, { name, team: document.getElementById("in-pteam").value.trim().slice(0, 24), scores: {}, pen: {}, ch: {}, joinedAt: Date.now() })) toast(name + " er med", "🙋");
    document.getElementById("in-pname").value = ""; refresh(); document.getElementById("in-pname")?.focus();
  };
}

/* ---------- boot ---------- */
function startFromHash() {
  const r = location.hash.match(/^#rute-([a-z0-9]{4,12})$/i);
  if (r) { history.replaceState(null, "", location.pathname + location.search); go({ name: "home" }); return playRoute(r[1].toLowerCase()); }
  const m = location.hash.match(/^#g-([a-z0-9]{4,12})$/i);
  go(m ? { name: "game", gid: m[1].toLowerCase() } : { name: "home" });
}
// v629: a route can travel. «Spill ruta selv» links open the same bars, drinks and pars as a new round of your own,
// so the route's leaderboard gets other groups on it. Only the route is copied: no names, teams or photos.
const routeLink = G => (IN_CLAUDE ? ARTIFACT_URL : NATIVE ? WEB_URL : location.origin + location.pathname) + "#rute-" + G.gid;
const routeShareable = G => boardOn() && !IN_CLAUDE && G.holes.length >= 3;
async function playRoute(gid) {
  if (typeof backend.get !== "function") return;
  let m = null; try { m = await backend.get(gid, "meta"); } catch {}
  const holes = Array.isArray(m?.holes) ? m.holes : m?.holes && typeof m.holes === "object" ? Object.values(m.holes) : [];
  const hs = holes.filter(h => h && typeof h.name === "string" && h.name.trim()).map(h => { const o = { name: String(h.name).slice(0, 80), drink: String(h.drink || "Pils").slice(0, 40), par: Math.max(1, Math.min(9, Math.round(+h.par) || 3)) };
    for (const k of ["address", "lat", "lon", "ute", "was"]) if (h[k] != null && h[k] !== "") o[k] = h[k]; return o; });
  if (hs.length < 3) return toast("Fant ikke ruta. Kanskje lenken er kuttet.", "🤔");
  const area = typeof m.area === "string" ? m.area.slice(0, 60) : "";
  draft = { step: 2, name: (area ? `Pubgolf på ${area}` : "Pubgolf").slice(0, 60), area, count: hs.length, price: typeof m.price === "string" ? m.price : "blandet", ute: false,
    holes: withChallenges(hs), busy: false, note: "Samme barer, drinker og par som ruta dere fikk tilsendt. Bytter dere en bar, blir det en ny toppliste.", players: [], mode: backend.live ? "teams" : "ref" };
  buzz(); go({ name: "create" }); window.scrollTo(0, 0); track("spill_ruta");
}
async function shareRoute(G) {
  track("del_ruta");
  const rec = (data.rboard?.[routeKey(G.holes)]?.list || [])[0];
  const text = `${rec ? `Rekorden på ruta vår er ${fmtAvg(rec.avg) === "E" ? "akkurat på par" : fmtAvg(rec.avg) + " mot par"} (${rec.emoji} ${rec.name}). Klarer dere å slå den?` : "Spill samme pubgolf-rute som oss og se om dere slår oss."} ${G.holes.map(h => h.name).join(" → ")}`;
  const url = routeLink(G);
  if (navigator.share) { try { await navigator.share({ text, url }); return; } catch (e) { if (e?.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(text + "\n" + url); toast("Lenken til ruta er kopiert", "📋"); }
  catch { openSheet(`<div class="shead"><div><h3>Lenken til ruta</h3><p class="small muted">Merk teksten og kopier den</p></div></div><textarea class="resulttext" readonly rows="4">${esc(text + "\n" + url)}</textarea>`, el => el.querySelector("textarea").select()); }
}
// v412: the phone's back button (or a swipe back) walks back inside the app, one step at a time, instead of leaving it:
// a sheet closes first, then the same step back as the arrow in the bar. A guard entry in history catches the press.
const backGuard = () => { if (view?.name !== "home" && !history.state?.pt) try { history.pushState({ pt: 1 }, "", location.href); } catch {} };
addEventListener("popstate", () => {
  if (history.state?.pt) { if (view?.name === "home") history.back(); return; } // a stale guard from an earlier screen: step past it
  const hm = location.hash.match(/^#g-([a-z0-9]{4,12})$/i); if (hm && hm[1].toLowerCase() !== view?.gid) return; // a link to another round: hashchange opens it
  const cer = document.querySelector(".ceremony:not(.out)"), cd = document.querySelector(".countdown:not(.out)");
  if (cer?.onback) cer.onback();
  else if (cd) cd.click();
  else if (document.getElementById("sheetbg")) closeSheet();
  else if (view?.name !== "home" && typeof setBar.back === "function") setBar.back();
  backGuard();
});
addEventListener("hashchange", () => { if (history.state?.pt) return; if (/^#rute-/i.test(location.hash)) return startFromHash(); const m = location.hash.match(/^#g-([a-z0-9]{4,12})$/i); if (m && m[1].toLowerCase() !== view.gid) startFromHash(); });
document.body.insertAdjacentHTML("beforeend", `<div class="netpill" id="netpill" role="status" aria-live="polite" hidden><b>Mistet nettet</b><span>Det dere fører, huskes og sendes når nettet er tilbake.</span></div>`);
startFromHash();
// v631: links that reach the iOS app (Safari's banner, partee:// links, later universal links) open the round or route there
// A cold start from a link can bring the same URL twice (getLaunchUrl and a retained appUrlOpen): handle it once.
let lastAppLink = { s: "", at: 0 };
function openAppLink(u) {
  const s = String(u || ""); if (!s || (s === lastAppLink.s && Date.now() - lastAppLink.at < 5000)) return; lastAppLink = { s, at: Date.now() };
  const r = s.match(/(?:#rute-|^partee:\/\/rute\/)([a-z0-9]{4,12})/i), g = s.match(/(?:#g-|^partee:\/\/g\/)([a-z0-9]{4,12})/i);
  if (r) { go({ name: "home" }); return playRoute(r[1].toLowerCase()); }
  if (g && g[1].toLowerCase() !== view?.gid) go({ name: "game", gid: g[1].toLowerCase() });
}
if (NATIVE) { const ap = window.Capacitor?.Plugins?.App; if (ap) { try { ap.addListener("appUrlOpen", e => openAppLink(e?.url)); ap.getLaunchUrl?.().then(e => e?.url && openAppLink(e.url)).catch(() => {}); } catch {} } }
const fallBack = () => { if (backend.kind === "wait") { backend = localBackend(); go(view.name === "create" ? view : { ...view }); } };
if (IN_CLAUDE) setTimeout(fallBack, 11000);
if (IN_CLAUDE) window.claude.use("db").then(async db => {
  if (!db) return fallBack();
  backend = dbBackend(db);
  try { const user = await window.claude.use("user"); if (user && (await user.can("data.write")) === false) readOnly = true; } catch {}
  if (draft && !draft.modeTouched) draft.mode = "teams";
  go(view.name === "create" ? view : { ...view });
}).catch(fallBack);
// Any team photo badge opens the photo big, on every tab. Team cards on «Lagene» lift first and open themselves.
app.addEventListener("click", e => { const b = e.target.closest("[data-tpic]"); if (!b || !data.G || b.classList.contains("lteam")) return; e.stopPropagation(); buzz(8); teamPicSheet(data.G, b.dataset.tpic); });
app.addEventListener("keydown", e => { if (e.key !== "Enter" && e.key !== " ") return; const b = e.target.closest?.("[data-tpic]"); if (!b || !data.G || b.classList.contains("lteam")) return; e.preventDefault(); teamPicSheet(data.G, b.dataset.tpic); });
// v488: the iOS app asks once that the player is 18 or older and reminds them to drink sensibly (App Store guideline 1.4.3).
// The web app stays as it is. A «no» keeps the gate up with a short note instead of closing the app.
function ageGate() {
  if (!NATIVE || ls.get("pubgolf.age18", false)) return;
  document.body.insertAdjacentHTML("beforeend", `<div class="agegate" id="agegate" role="dialog" aria-modal="true" aria-labelledby="agett"><div class="agecard"><span class="ageflag" aria-hidden="true">⛳</span><h2 id="agett">Velkommen til klubbhuset</h2><p>Partee er pubgolf for voksne. Du må være over 18 år for å spille.</p><p class="agevett">Drikk med vett, ta det i ditt eget tempo, og kom deg trygt hjem.</p><button class="primary" id="age18">Jeg er over 18 år</button><button class="ghost" id="ageno">Jeg er under 18</button><p class="ageout" id="ageout" hidden>Da må du vente litt med Partee. Velkommen tilbake når du har fylt 18!</p></div></div>`);
  const g = document.getElementById("agegate"); document.getElementById("age18").focus();
  document.getElementById("age18").addEventListener("click", () => { ls.set("pubgolf.age18", true); buzz(20); g.classList.add("out"); setTimeout(() => g.remove(), 300); });
  document.getElementById("ageno").addEventListener("click", () => { document.getElementById("ageout").hidden = false; document.getElementById("age18").hidden = true; document.getElementById("ageno").hidden = true; });
}
ageGate();
// v491: the iOS status bar follows the screen: dark text on the cream pages, light text over the green full-screen moments
// (countdown, prize-giving, age check). Only in the app, and only when the plugin is there.
(function statusBar() {
  const sb = NATIVE && window.Capacitor?.Plugins?.StatusBar; if (!sb) return;
  let last = "";
  const set = () => { const dark = !!document.querySelector(".ceremony, .countdown, .agegate"), want = dark ? "DARK" : "LIGHT"; if (want === last) return; last = want; Promise.resolve(sb.setStyle({ style: want })).catch(() => {}); };
  new MutationObserver(set).observe(document.body, { childList: true }); set();
})();
// v511: in the iOS app the text follows «Større tekst» in iOS settings (Dynamic Type). iOS gives -apple-system-body as 17px at the
// standard setting; we scale the root by the same ratio, never below our normal size and at most to double, so standard text looks as before.
(function dynamicType() {
  if (!NATIVE || !window.CSS?.supports?.("font", "-apple-system-body")) return;
  const probe = document.createElement("span"); probe.className = "dtprobe"; probe.setAttribute("aria-hidden", "true");
  probe.style.cssText = "position:absolute;visibility:hidden;pointer-events:none;font:-apple-system-body"; document.body.appendChild(probe);
  const apply = () => { const px = parseFloat(getComputedStyle(probe).fontSize) || 17, k = Math.min(2, Math.max(1, px / 17));
    document.documentElement.style.fontSize = k > 1.01 ? `${Math.round(k * 1000) / 10}%` : ""; document.documentElement.classList.toggle("dtbig", k > 1.01); };
  apply(); document.addEventListener("visibilitychange", () => { if (!document.hidden) apply(); });
})();

// v567: teams sharing a place are joined on Lagtavla: a line ties their rank badges together, and one line under the group says it in words.
function tieSpot(rows, i) {
  const on = r => r && (r.started || r.bonus), t = rows[i];
  if (!on(t)) return {};
  return { prev: on(rows[i - 1]) && rows[i - 1].rank === t.rank, next: on(rows[i + 1]) && rows[i + 1].rank === t.rank };
}
function tieCap(rows, i, myT, G) {
  const t = rows[i], grp = rows.filter(r => (r.started || r.bonus) && r.rank === t.rank), mine = grp.some(r => r.tm.id === myT);
  const others = grp.filter(r => r.tm.id !== myT).map(r => esc(r.tm.name));
  const and = a => a.length > 1 ? a.slice(0, -1).join(", ") + " og " + a[a.length - 1] : a[0] || "";
  const nums = ["", "", "To", "Tre", "Fire", "Fem", "Seks"];
  const who = mine ? `Dere og ${and(others)}` : grp.length > 3 ? `${nums[grp.length] || grp.length} lag` : and(others);
  const place = t.rank === 1 ? "i ledelsen" : `på ${t.rank}. plass`;
  // v570: once the tied teams are all in, «Neste bar avgjør» is wrong: an open award with bonus can still split them, otherwise it ended level.
  const allIn = G && grp.every(r => r.tm.done), open = G && G.meta.awards.some((a, k) => +a.bonus > 0 && !awardResult(G, k).winner);
  const end = !allIn ? `står likt ${place} på ${fmtAvg(t.total)}. Neste bar avgjør.` : open ? `står likt ${place} på ${fmtAvg(t.total)}. Kåringene kan fortsatt skille ${mine ? "dere" : "lagene"}.` : `endte likt ${place} på ${fmtAvg(t.total)}.`;
  return `<p class="tiecap${mine ? " mine" : ""}${allIn ? " final" : ""}"><span aria-hidden="true">🤝</span><span>${who} ${end}</span></p>`;
}

// v569: on Lagene, how many teams have a photo, and what the best one is worth, while there is still time to take one.
function picCount(G, me) {
  if (G.status !== "live") return "";
  const ts = teamsByPlace(G).filter(t => t.players.length), has = ts.filter(t => t.photo).length;
  if (ts.length < 2 || has === ts.length) return "";
  const ai = G.meta.awards.findIndex(a => /bilde/i.test(a.title)), a = G.meta.awards[ai];
  if (a && awardResult(G, ai).winner) return "";
  const worth = a && +a.bonus ? ` «${esc(a.title)}» gir −${+a.bonus} slag.` : "";
  const nudge = me && !me.photo ? " Dere mangler fortsatt deres." : "";
  return `<p class="piccount"><span class="pcdots" aria-hidden="true">${ts.map((t, k) => `<i class="${t.photo ? "on" : ""}" style="--pk:${k}"></i>`).join("")}</span><span><b>${has} av ${ts.length} lag</b> har lagbilde.${worth}${nudge}</span></p>`;
}

// v571: after you vote, the hint under an award says who you voted for and how to change it, instead of still asking you to vote.
function voteNote(t, kind, i, id) {
  const fresh = view.voteAt && view.voteAt.k === i + ":" + id && Date.now() - view.voteAt.at < 900;
  return `<span class="small myvoted${fresh ? " fresh" : ""}"><i aria-hidden="true">✓</i><span>Dere stemte på ${esc(t.emoji)} ${esc(t.name)}. Trykk på et annet ${kind} for å bytte.</span></span>`;
}
