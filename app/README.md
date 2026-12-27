# Partee på App Store

Webappen pakkes som iOS-app med Capacitor 7 (Swift Package Manager, ingen CocoaPods).
Bundle-ID er `no.partee.app`. Den kan byttes i Xcode under Signing & Capabilities.

## Bygg og send inn (Mac med Xcode 16 eller nyere)

1. `node build.js` i rotmappen, så `index.html` er fersk.
2. `cd app && npm install && npm run sync`. Dette kopierer webappen til `www/` og inn i Xcode-prosjektet.
3. `npm run open` åpner prosjektet i Xcode.
4. Velg «App» → Signing & Capabilities → Team: Apple-utviklerkontoen din. Bytt bundle-ID hvis `no.partee.app` er tatt.
5. Velg «Any iOS Device (arm64)» og gå til Product → Archive.
6. Når arkivet er ferdig, velg Distribute App → App Store Connect → Upload.
7. I App Store Connect fyller du inn teksten fra `appstore.md`, laster opp skjermbildene fra `screenshots/`, og sender til vurdering.

Ikonet tegnes med `node dev/ikon.js` (lagres som `app/ikon-1024.png`), og `node app/icons.js` lager app-ikonet, icon.png og oppstartsbildet fra det. Skjermbildene lages med `node app/screenshots.js` mens dev-serverne kjører (`bash dev/up.sh`).

## Det appen gjør annerledes enn nettsiden

- Temapakkene (utdrikningslag, gutta-tur og bursdag, fadderuke, No Shame) kjøpes bare i appen. Kjøpet går gjennom en liten egen plugin i `partee-store/` som bruker StoreKit 2 (iOS 15 eller nyere). `npm run sync` tar den med i Xcode-prosjektet. Produktene må lages i App Store Connect, se `appstore.md`.
- For å prøve kjøp uten App Store Connect: kjør appen fra Xcode i simulatoren. Det delte schemet bruker `ios/App/Partee.storekit` med de fire pakkene, så kjøpsarket kommer opp uten ekte Apple-ID. Arkiv og opplasting påvirkes ikke. Testkjøpene forsvinner når appen slettes fra simulatoren.

- Første gang spør den om du er over 18 år, og minner om å drikke med vett. Dette er for App Store-regel 1.4.3.
- Invitasjoner og delebildet peker på https://jenzert.github.io/partee/, så venner uten appen kan bli med i nettleseren.
- Den er bare for iPhone og bare i stående format.

## Når Apple har godkjent kontoen

1. Logg inn på App Store Connect og lag en ny app: plattform iOS, navn fra `appstore.md`, språk norsk (bokmål), bundle-ID `no.partee.app`, SKU for eksempel `partee-1`.
2. Bygg og last opp som beskrevet over (punkt 1 til 6). Det tar 10 til 30 minutter før bygget dukker opp under TestFlight.
3. Prøv bygget selv i TestFlight på iPhonen før du sender det.
4. Under versjon 1.0: lim inn tekstene, last opp de sju bildene fra `screenshots/` under 6,9" iPhone, og velg bygget.
5. Fyll ut «App Privacy», aldersgrense, pris og innholdsrettigheter slik det står i `appstore.md`.
6. Lim inn merknaden til vurderingen og trykk «Add for Review», så «Submit». Første vurdering tar vanligvis ett til tre døgn.
