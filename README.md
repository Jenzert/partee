# Partee ⛳🍺

Pubgolf med gjengen. Hvert lag blir med i en lobby med en kode på sin egen mobil og fører slurkene selv, mens tavla oppdaterer seg live hos alle. Vil dere heller ha én dommer som fører for alle, går det også.

**Spill:** https://jenzert.github.io/partee/

## Slik henger det sammen

- `index.html` er hele appen. Den bygges fra `src/` med `node build.js`.
- `config.js` peker på Firebase Realtime Database. Tom `firebaseUrl` betyr at appen kjører på én mobil (dommermodus) uten nett-synk.
- Ingen Firebase-SDK: appen snakker med databasen over REST og strømmer endringer med `EventSource`.
- Barforslag kommer fra OpenStreetMap (Nominatim + Overpass) på nettsiden, og fra Claude når appen åpnes som artifact i claude.ai.

## Databasen

Lagringen ligger under `games/{kode}` med `meta`, `teams`, `players`, `feed` og `votes`.
Testmodusen i Firebase stenger 2. januar 2027. Lim inn reglene fra `database.rules.json` under
**Realtime Database → Rules** i Firebase-konsollen før det, eller kjør `firebase deploy --only database`.

## Utvikling

```sh
node build.js                      # bygger index.html og dist/partee.html (artifact-versjonen)
dev/up.sh                          # starter falsk database og testservere
node dev/test-lobby.js             # tre mobiler: lobby, lagføring, avstemning
node dev/test-ref.js               # dommermodus, OSM-forslag, sen deltaker, brudd i nettet
node dev/test-race.js              # to lag i mål samtidig
node dev/test-sync.js              # to mobiler på samme lag, omlasting, samtidige trykk
node dev/widths.js 360 390 430     # skjermbilder i flere bredder
```
