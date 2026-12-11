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

Ikonet og oppstartsbildet lages med `node app/icons.js`. Skjermbildene lages med `node app/screenshots.js` mens dev-serverne kjører (`bash dev/up.sh`).

## Det appen gjør annerledes enn nettsiden

- Første gang spør den om du er over 18 år, og minner om å drikke med vett. Dette er for App Store-regel 1.4.3.
- Invitasjoner og delebildet peker på https://jenzert.github.io/partee/, så venner uten appen kan bli med i nettleseren.
- Den er bare for iPhone og bare i stående format.
