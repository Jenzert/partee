# Lenker som åpner appen

## Klart fra neste bygg (v631)

- Safari viser Apples app-banner øverst på jenzert.github.io/partee. Har man appen, står det «Åpne», og appen går rett til runden eller ruta lenken gjaldt.
- Appen tar imot `partee://g/<kode>` og `partee://rute/<kode>`, og vanlige nettlenker med `#g-` eller `#rute-` (via `@capacitor/app`).
- Bygget trenger `npm install` i app/ før `npm run sync`, fordi `@capacitor/app` er ny.

## Universelle lenker (lenken åpner appen direkte fra Meldinger, Snapchat osv.)

Dette krever to ting som ikke finnes i dag:

1. **Filen `apple-app-site-association` i roten av domenet**, altså `https://jenzert.github.io/.well-known/apple-app-site-association`. Partee ligger under `/partee/`, og den adressen kan ikke ha filen. Det trengs enten et nytt repo `Jenzert/jenzert.github.io` (GitHub Pages for brukeren), eller et eget domene (for eksempel partee.no) som peker til siden.
2. **Team-ID-en** fra developer.apple.com > Membership (ti tegn). Den står i filen nedenfor i stedet for `TEAMID`.

Når de er på plass:

- Legg `apple-app-site-association` (filen i denne mappa, med Team-ID-en) i `.well-known/` i roten av domenet. For GitHub Pages trengs også en tom `.nojekyll`.
- Slå på Associated Domains under Signing & Capabilities i Xcode og legg til `applinks:jenzert.github.io` (eller det nye domenet).
- Byttes domenet, må `WEB_URL` i src/1-core.js og og:url i build.js endres også.
