// v601: Kveldens historie. Once the round is over the night plays back as a short story, one card at a time like
// a phone story: the bars, the best shot, the photos, the duels, the awards and finally the winner. Tap right for the next
// card, left for the one before; it also moves on by itself. The last card shares the result picture.
const STORY_MS = 5200;
function storySlides(G) {
  const { rows, teamRows } = standings(G), holes = G.holes, played = rows.filter(r => r.thru), S = [];
  const teams = G.mode === "teams", on = podium(G), solo = on[0]?.solo;
  const sips = played.reduce((a, r) => a + r.strokes, 0);
  let dist = 0; for (let i = 1; i < holes.length; i++) if (hasPos(holes[i - 1]) && hasPos(holes[i])) dist += km(holes[i - 1], holes[i]);
  const day = G.meta.startedAt ? nbDate(G.meta.startedAt, { weekday: "long", day: "numeric", month: "long" }) : "";
  const n = teams ? teamRows.length : played.length;
  S.push({ k: "cover", bg: "gold", html: `<span class="stk">Kveldens historie</span><h2>${esc(G.meta.name)}</h2><p class="stsub">${esc([G.meta.area, day].filter(Boolean).join(" · "))}</p>
    <div class="stnums"><span><b>${n}</b>${teams ? (n === 1 ? "lag" : "lag") : (n === 1 ? "spiller" : "spillere")}</span><span><b>${holes.length}</b>${holes.length === 1 ? "bar" : "barer"}</span>${sips ? `<span><b>${sips}</b>slurker</span>` : ""}</div>${MASCOT}` });
  S.push({ k: "route", bg: "green", html: `<span class="stk">Runden</span><h2>${holes.length} barer${dist ? `, ${fmtKm(dist)} til fots` : ""}</h2>
    <ol class="stroute${holes.length > 5 ? " many" : ""}${holes.length > 9 ? " two" : ""}">${holes.map((h, i) => `<li style="--k:${i}"><span class="srno">${i + 1}</span><span class="grow"><strong>${esc(h.name)}</strong><small>${esc(h.drink)} · par ${h.par}${h.ute ? " · ☀️" : ""}</small></span></li>`).join("")}</ol>` });
  let shot = null;
  played.forEach(r => holes.forEach((h, i) => { const s = r.p.scores[i]; if (!Number.isFinite(s)) return; const d = holeTotal(r.p, i) - h.par; if (!shot || d < shot.d || (d === shot.d && s < shot.s)) shot = { p: r.p, i, d, s }; }));
  if (shot && shot.d < 0) { const t = golfTerm(shot.d, shot.s)[0].replace("!", "");
    S.push({ k: "shot", bg: "sky", html: `<span class="stk">Kveldens slag</span><div class="stbig" aria-hidden="true">⛳</div><h2>${esc(t)}</h2><p class="stsub"><b>${esc(shot.p.name)}</b>${teams && shot.p.teamObj ? ` fra ${esc(shot.p.teamObj.name)}` : ""} på ${esc(holes[shot.i].name)}: ${shot.s} ${shot.s === 1 ? "slurk" : "slurker"} på par ${holes[shot.i].par}</p>` }); }
  const pics = teams ? G.teams.filter(t => t.photo) : [], snaps = G.album || [];
  if (pics.length || snaps.length >= 2) {
    const imgs = [...pics.map(t => ({ img: t.photo, cap: `${t.emoji} ${t.name}` })), ...snaps.map(a => ({ img: a.img, cap: holes[a.hole]?.name || "" }))].slice(0, 6);
    S.push({ k: "pics", bg: "pink", html: `<span class="stk">${pics.length ? "Lagbildene" : "Bildene"}</span><h2>${pics.length && snaps.length ? `${pics.length} lagbilder og ${snaps.length} fra barene` : pics.length ? (pics.length === 1 ? "Ett lagbilde" : `${pics.length} lagbilder`) : `${snaps.length} bilder fra barene`}</h2>
      <div class="stpics n${imgs.length}">${imgs.map((x, k) => `<figure style="--k:${k}"><img src="${x.img}" alt=""><figcaption>${esc(x.cap)}</figcaption></figure>`).join("")}</div>` });
  }
  const du = (G.duels || []).map(d => ({ d, r: duelResult(G, d) })).filter(x => x.r.settled);
  if (du.length) S.push({ k: "duels", bg: "coral", html: `<span class="stk">Duellene</span><h2>${du.length === 1 ? "Én duell" : `${du.length} dueller`}</h2>
    <div class="stlist">${du.map(({ d, r }, k) => { const a = G.byId[d.from], b = G.byId[d.to], w = G.byId[r.winner]; return `<div class="strow" style="--k:${k}"><span class="sre" aria-hidden="true">⚔️</span><span class="grow"><strong>${esc(a.emoji)} ${esc(a.name)} <i>mot</i> ${esc(b.emoji)} ${esc(b.name)}</strong><small>${w ? `${esc(w.name)} vant på ${esc(holes[d.hole].name)}, −${DUEL_BONUS}` : `Uavgjort på ${esc(holes[d.hole].name)}`}</small></span></div>`; }).join("")}</div>` });
  const T = computeTitles(G, rows).slice(0, 4);
  if (T.length) S.push({ k: "titles", bg: "lime", html: `<span class="stk">Kveldens titler</span><h2>Tallene har talt</h2>
    <div class="stlist">${T.map((x, k) => `<div class="strow" style="--k:${k}"><span class="sre" aria-hidden="true">${x.e}</span><span class="grow"><strong>${esc(x.t)}</strong><small>${esc(listNames(x.who.map(p => p.name)))} · ${esc(x.val)}</small></span></div>`).join("")}</div>` });
  const won = (G.meta.awards || []).map((a, i) => ({ a, w: awardResult(G, i).winner })).filter(x => x.w && G.byId[x.w]).sort((x, y) => /bilde/i.test(y.a.title) - /bilde/i.test(x.a.title));
  if (won.length) { const pw = won.find(x => /bilde/i.test(x.a.title)), ph = pw && G.byId[pw.w].photo;
    S.push({ k: "awards", bg: "purple", html: `<span class="stk">Kåringene</span><h2>${won.length === 1 ? "Kveldens kåring" : `${won.length} kåringer`}</h2>${ph ? `<img class="stwinpic" src="${ph}" alt="Lagbildet til ${esc(G.byId[pw.w].name)}">` : ""}
      <div class="stlist">${won.map(({ a, w }, k) => `<div class="strow" style="--k:${k}"><span class="sre" aria-hidden="true">${AWARD_EMO[a.title] || "⭐"}</span><span class="grow"><strong>${esc(a.title)}</strong><small>${esc(G.byId[w].emoji)} ${esc(G.byId[w].name)}${a.bonus ? ` · −${a.bonus} slag` : ""}</small></span></div>`).join("")}</div>` }); }
  if (on.length) { const top = on[0], tie = on[1] && on[1].rank === top.rank, nm = solo ? top.tm.name : `${top.tm.emoji} ${top.tm.name}`;
    S.push({ k: "win", bg: "gold", html: `<span class="stk">${tie ? "Det ble likt" : "Og vinneren er"}</span><div class="stbig stcrown" aria-hidden="true">🏆</div><h2 class="stwin">${tie ? esc(on.filter(r => r.rank === 1).map(r => r.tm.name).join(" og ")) : esc(nm)}</h2>
      <p class="stsub">${solo ? `${fmtPar(top.total)} mot par` : `${fmtAvg(top.total) === "E" ? "Akkurat på par" : fmtAvg(top.total) + " i snitt mot par"}`}</p>
      <ol class="stpod">${on.slice(0, 4).map((r, k) => `<li style="--k:${k}"><span>${["🥇", "🥈", "🥉"][r.rank - 1] || r.rank + "."}</span><strong>${esc(solo ? r.tm.name : r.tm.emoji + " " + r.tm.name)}</strong><b>${solo ? fmtPar(r.total) : fmtAvg(r.total)}</b></li>`).join("")}</ol>
      <div class="stacts"><button class="primary" id="stshare">📸 Del resultatet</button><button class="ghost" id="stagain">↺ Se igjen</button></div>`, end: true }); }
  return S;
}
// The words of a card, piece by piece with spaces between, leaving out what is hidden from screen readers (the emoji).
function storyWords(el) {
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), t = []; let n;
  while ((n = w.nextNode())) { const v = n.nodeValue.replace(/\s+/g, " ").trim(); if (v && !n.parentElement.closest('[aria-hidden="true"]:not(.stslide), svg')) t.push(v); }
  return t.join(" ");
}
function storyOpen(G) {
  const S = storySlides(G); if (S.length < 2) return;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, back = document.activeElement;
  const el = document.createElement("div");
  el.className = "story"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Kveldens historie. Bla med piltastene.");
  el.innerHTML = `<div class="stbars" aria-hidden="true">${S.map(() => `<i><b></b></i>`).join("")}</div><button class="stx" aria-label="Lukk historien">✕</button>
    <div class="stslides">${S.map((s, k) => `<section class="stslide st-${s.k}" data-bg="${s.bg}" aria-hidden="true" aria-label="${k + 1} av ${S.length}">${s.html}</section>`).join("")}</div>
    <button class="stnav stprev" aria-label="Forrige"></button><button class="stnav stnext" aria-label="Neste"></button><p class="sr-only" aria-live="polite" id="stlive"></p>`;
  document.body.appendChild(el); document.body.classList.add("storyon");
  const slides = [...el.querySelectorAll(".stslide")], bars = [...el.querySelectorAll(".stbars i")];
  let cur = -1, timer = 0, startAt = 0, left = STORY_MS, held = false;
  const stopT = () => { clearTimeout(timer); timer = 0; };
  let kb = false; const run = () => { stopT(); if (S[cur].end || calm || kb) return; /* with reduced motion nothing moves by itself: tap to go on */ startAt = Date.now(); timer = setTimeout(() => show(cur + 1), left); };
  function show(k) {
    if (k < 0) k = 0; if (k >= S.length) return close();
    slides.forEach((s, j) => { s.classList.toggle("on", j === k); s.setAttribute("aria-hidden", j === k ? "false" : "true"); });
    bars.forEach((b, j) => { b.className = j < k ? "done" : j === k ? (S[k].end ? "done" : "now") : ""; b.style.setProperty("--sd", STORY_MS + "ms"); });
    // v608: a screen reader hears which card this is and what it says, since the card itself only changes its visibility
    const live = el.querySelector("#stlive"); if (live) live.textContent = `Kort ${k + 1} av ${S.length}. ${storyWords(slides[k]).slice(0, 300)}`;
    el.dataset.bg = S[k].bg; cur = k; left = STORY_MS; el.classList.remove("held");
    if (S[k].k === "win" && !calm) setTimeout(() => { if (cur === k && el.isConnected) confetti(120); }, 450);
    buzz(6); run();
  }
  function close() { stopT(); document.removeEventListener("keydown", key); el.classList.add("out"); document.body.classList.remove("storyon"); setTimeout(() => el.remove(), calm ? 0 : 220); back?.focus?.(); }
  const hold = on => { if (S[cur]?.end) return; held = on; el.classList.toggle("held", on);
    if (on) { stopT(); left = Math.max(400, left - (Date.now() - startAt)); } else run(); };
  const key = e => {
    // v608: with a keyboard nothing moves on by itself, and Tab stays inside the story
    if (e.key !== "Escape" && !kb) { kb = true; stopT(); bars[cur]?.classList.replace("now", "done"); }
    if (e.key === "Tab") { const f = [...el.querySelectorAll("button")].filter(b => b.offsetParent && !b.classList.contains("stnav")); const a = f.indexOf(document.activeElement);
      e.preventDefault(); (f[(a + (e.shiftKey ? -1 : 1) + f.length) % f.length] || f[0])?.focus(); return; }
    if (e.key === "Escape") close(); else if (e.key === "ArrowRight") show(cur + 1); else if (e.key === "ArrowLeft") show(cur - 1); };
  document.addEventListener("keydown", key);
  el.querySelector(".stx").onclick = close;
  // a short tap moves on; holding a finger down pauses the card, like any phone story
  let downAt = 0;
  el.querySelectorAll(".stnav").forEach(b => {
    b.addEventListener("pointerdown", () => { downAt = Date.now(); setTimeout(() => { if (downAt && Date.now() - downAt >= 280) hold(true); }, 300); });
    b.addEventListener("pointerup", () => { b._long = held; downAt = 0; if (held) hold(false); });
    b.addEventListener("pointercancel", () => { downAt = 0; if (held) hold(false); });
    b.onclick = () => { if (b._long) { b._long = false; return; } show(cur + (b.classList.contains("stnext") ? 1 : -1)); };
  });
  el.querySelector("#stagain")?.addEventListener("click", () => show(0));
  el.querySelector("#stshare")?.addEventListener("click", async e => { const b = e.currentTarget; if (b.classList.contains("busy")) return; b.classList.add("busy"); const was = b.innerHTML; b.innerHTML = `Lager bildet <span class="spinner"></span>`;
    try { await shareResult(data.G || G); } finally { if (b.isConnected) { b.classList.remove("busy"); b.innerHTML = was; } } });
  show(0); el.querySelector(".stx").focus({ preventScroll: true });
}
