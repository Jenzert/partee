// Text lint for the app's Norwegian: no English UI words, no first-person app voice, no doubled words or loose spaces before punctuation.
const fs = require("fs");
let fails = 0; const check = (c, m) => { console.log(c ? "✓" : "✗", m); if (!c) fails++; };
const src = ["0-track", "1-core", "2-store", "3-views", "4-game", "5-board", "6-story"].map(f => fs.readFileSync(`${__dirname}/../src/${f}.js`, "utf8")).join("\n")
  .split("\n").filter(l => !/^\s*\/\//.test(l)).join("\n").replace(/\/\/[^\n"`']*$/gm, "");
const strings = [...src.matchAll(/"([^"\\\n]{4,})"|`([^`]{4,})`/g)].map(m => (m[1] || m[2]).replace(/\$\{[^}]*\}/g, "X")).filter(s => /[a-zæøå]{3,} [a-zæøå]{2,}/i.test(s) && !/[{};=]|=>|\(\)/.test(s));
const hits = re => [...new Set(strings.filter(s => re.test(s)))].slice(0, 4);
console.log("strenger sjekket:", strings.length);
let h = hits(/\b(Loading|Error|Cancel|Submit|Click|Settings|Welcome|Leaderboard|Please)\b/); check(!h.length, "ingen engelske ord i knapper og meldinger " + h.join(" | "));
h = hits(/\b(jeg er|jeg kan|jeg fant|jeg har)\b/i); check(!h.length, "appen snakker ikke som «jeg» " + h.join(" | "));
h = hits(/\b(\p{L}{3,}) \1\b/iu); check(!h.length, "ingen doble ord " + h.join(" | "));
h = hits(/ [,.!?](\s|$)/); check(!h.length, "ingen mellomrom før tegnsetting " + h.join(" | "));
h = hits(/\b(Gjør klart bildet|legg til selv)\b/); check(!h.length, "rettede formuleringer har ikke kommet tilbake (v463) " + h.join(" | "));
process.exit(fails ? 1 : 0);
