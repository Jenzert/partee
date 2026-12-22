# Partee ⛳🍺

Pubgolf med gjengen. Hvert lag blir med i en lobby med en kode på sin egen mobil og fører slurkene selv, mens tavla oppdaterer seg live hos alle. Vil dere heller ha én dommer som fører for alle, går det også.

**Spill:** https://jenzert.github.io/partee/

## Slik henger det sammen

- `index.html` er hele appen. Den bygges fra `src/` med `node build.js`.
- `config.js` peker på Firebase Realtime Database. Tom `firebaseUrl` betyr at appen kjører på én mobil (dommermodus) uten nett-synk.
- Ingen Firebase-SDK: appen snakker med databasen over REST og strømmer endringer med `EventSource`.
- Barforslag kommer fra OpenStreetMap (Nominatim + Overpass) på nettsiden, og fra Claude når appen åpnes som artifact i claude.ai.

## Designet: Klubbhuset

Appen ser ut som en gammel golfklubb: krempapir, mørk fairway-grønn, messing og en rød vimpel.

- Fargene og formene ligger som variabler øverst i `src/club.css` (`--bg`, `--card`, `--ink`, `--green`, `--gold`, `--coral`).
- CSS-en lastes i rekkefølgen `base.css`, `extra.css`, `club.css`. Klubbhus-laget ligger sist og overstyrer de to første.
- Overskrifter er satt i Fraunces, og brødtekst i Figtree.
- Scorekortet bruker golfmerkene: sirkel for under par og firkant for over par.
- Tavla viser løpet hull for hull, kveldens titler som premiesløyfer og et album med bilder fra barene.
### Funksjoner underveis

- **Temapakker:** utdrikningslag, gutta-tur og bursdag, fadderuke og No Shame. Verten kjøper dem én gang i iPhone-appen og velger dem i siste steg av oppsettet. Pakken bytter ut utfordringene og to av kåringene, og navnet til bruden, brudgommen eller bursdagsbarnet havner i utfordringene. De som blir med, betaler ingenting. Innholdet ligger i `PACKS` i `src/1-core.js`.
- **Lobbyen:** viser hvem som er vert og hvor mange lag som er klare. Verten kan sette starttid, og alle lagene ser en nedtelling.
- **Hullet:** har en klokke for hvor lenge laget har vært der, og knappene «Ta bilde» og «Hvem bestiller?». Med «Stengt? Bytt bar» kan laget bytte ut en full eller stengt bar, med forslag fra OpenStreetMap i nærheten.
- **Neste tee:** viser hvordan hullet gikk, hvor laget havnet på baren, veien videre og utfordringen på veien.
- **Lagsiden:** viser lagets kveld i fire tall: slurker, birdies, utfordringer og straffer.
- **Tavla:** har siste nytt øverst og trendpiler på lagtavla. Når runden er ferdig, kommer kveldens øyeblikk, løpet hull for hull, titlene, albumet og kåringene.
- **Premieutdelingen:** viser 3. plass, så 2. plass, så vinneren. Med fire lag eller flere får sisteplassen Treskjeen 🥄 først. Resultatet kan deles som bilde eller kopieres som tekst til gruppechatten.
- **Revansj:** fra den ferdige tavla kan noen sette opp samme rute på nytt med nye utfordringer og ny kode. Alle på den gamle tavla får et «Bli med»-kort, lagnavn, maskot og spillere fylles inn, og tavla i revansjen viser «Mot forrige runde» for hvert lag.
- **Angre:** trykket laget «Ferdig med hullet» for tidlig, kan de gå tilbake fra «Neste tee» så lenge ingen har ført på det nye hullet.
- **Rute-fanen:** viser under runden hvor langt laget har kommet og åpner resten av ruta i kart.
- **Forsiden:** har et «Fortsett»-kort når kveldens runde pågår, og viser kveldens runder først. Eldre runder ligger bak «Vis alle».
- **Tilgjengelighet:** +/− leser opp ny stilling for skjermleser, fokuset blir på knappen etter hvert trykk, og ark lukkes med Escape eller ved å dra dem ned.

- **Uten nett:** `sw.js` lar appen åpne seg uten dekning (bare på https). Slurker som ikke kom fram, venter i en kø på mobilen og sendes når nettet er tilbake, også etter at appen har vært lukket.
- **Regelfilmen:** «Se reglene som film» øverst i reglene spiller `regler.mp4`, 45 sekunder der golfballen fra ikonet viser reglene. Den tegnes av `dev/regelvideo.html` og lages på nytt med `node dev/regelvideo.js` (trenger ffmpeg). Knappen vises ikke inne i claude.ai.
- **Lenkebilde:** `og.png` vises når lenken deles i gruppechatter. Lag det på nytt med `node dev/og.js`.

- Appen holder seg i lyst tema (`color-scheme: only light`) og er sjekket ned til 320px bredde.

## Statistikk og feillogg

- `src/0-track.js` teller anonymt hvor mye appen brukes og melder fra om feil. Ingen navn, runde-koder eller enhetsnummer sendes.
- Tellerne ligger under `stats/` i Firebase: `d/{dag}/{hendelse}`, `w/{uke}/brukere`, `m/{måned}/brukere` og `a/{måned}/{område}`. Unike brukere telles med et merke på mobilen for siste dag, uke og måned.
- Feil (JavaScript, brutte løfter og skriv databasen avviser) ligger under `errors/`, hver ulike feil én gang per økt.
- Se alt på **https://jenzert.github.io/partee/statistikk.html**.
- Sporingen er av på localhost. Slå den på med `localStorage["partee.track"] = "1"`, eller av på en mobil med `"0"`.
- Nye hendelser: kall `track("navn")` der det skjer, og gi den et norsk navn i `LABELS` i `statistikk.html`.

## Databasen

Lagringen ligger under `games/{kode}` med `meta`, `teams`, `players`, `feed`, `votes` og `photos`.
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
node dev/test-swap.js              # «Bytt bar» spør én gang før ruta endres for alle
node dev/test-solo.js              # et tomt lag holder ikke runden igjen; ferdig lag kan avslutte en runde som står stille
node dev/test-night.js             # hel kveld: fire mobiler, nettbrudd, bytte av bar, bilder, stemmer, seremoni
node dev/test-sporing.js          # anonyme tellere og feillogg (EMU=http://127.0.0.1:9100 prøver reglene i Firebase-emulatoren)
node dev/test-refnight.js          # dommer fører 16 spillere i 9 hull på treg mobil, tilskuer følger tavla
node dev/edge.js                   # 18 hull og 10 lag med lange navn, skjermbilder i dev/shots/edge-*
node dev/widths.js 320 360 390 430 # skjermbilder i flere bredder, varsler om noe stikker utenfor
```

Testene legger skjermbilder i `dev/shots/`. Kjør `dev/up.sh` på nytt hvis testene ikke får kontakt med serverne.
