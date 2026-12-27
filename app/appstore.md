# Tekst til App Store Connect

**Navn** (maks 30 tegn): Partee: pubgolf med gjengen

**Undertittel** (maks 30 tegn): Barrunde med lag og live tavle

**Kategori:** Underholdning (sekundær: Sosiale nettverk)

**Aldersgrense:** I spørreskjemaet svarer du «Hyppig/intenst» på alkohol, tabakk eller narkotika. Da blir appen 18+.

**Nøkkelord** (maks 100 tegn):
pubgolf,barrunde,utepils,lag,poengtavle,utdrikningslag,julebord,golf,venner,duell,kåring

**Reklametekst** (maks 170 tegn, kan endres uten ny vurdering):
Sett opp ruta, del koden, og la tavla gjøre resten. Lagdueller, lagbilde, kåringer og premieutdeling når siste lag er i mål.

**Beskrivelse:**

Partee er pubgolf for gjengen. Hver bar er et hull, hvert lag fører på sin egen mobil, og tavla oppdaterer seg live hos alle.

SETT OPP RUNDEN PÅ ET MINUTT
Velg barer i nærheten eller legg dem inn selv. Appen foreslår drink og par for hvert hull, og steder med uteservering er merket, så det er lett å finne en utepils. Del koden eller QR-koden, så er de andre med.

LAGENE
Hvert lag får navn, maskot og lagbilde. Lagbildene konkurrerer om «Beste lagbilde», og lagene stemmer på hverandres bilder.

UNDERVEIS
Se hvor de andre lagene er på ruta, hvem som leder, og hva som skal til for å ta dem igjen. Utfordringer på veien kan gi trekk i poengsummen, og nyhetsstripa forteller hva som skjer på de andre barene.

LAGDUELLER
Hvert lag kan utfordre et annet lag til duell én gang i løpet av kvelden. Laget som tar færrest slurker i snitt på det hullet, får ett slag i trekk.

PREMIEUTDELINGEN
Når siste lag er i mål, kommer 3. plass, 2. plass og vinneren, med kåringene til slutt. Etterpå kan dere se kveldens historie: barene, kveldens slag, lagbildene, duellene og vinneren, kort for kort. Resultatet kan deles som bilde i gruppechatten.

DOMMERMODUS
Vil dere heller ha én som fører for alle, går det også, og da trengs det ikke nett.

JULEMODUS
Til julebordet er det egne utfordringer, snø og «Kveldens julemester».

Partee er for deg som er over 18 år. Drikk med vett, ta det i ditt eget tempo, og kom deg trygt hjem.

**Nettadresse for støtte:** https://jenzert.github.io/partee/personvern.html
**Nettadresse for personvern:** https://jenzert.github.io/partee/personvern.html

**Personvern i App Store Connect («App Privacy»):**
- Data som samles inn: Bilder (brukerinnhold) og Navn (kallenavn i runden). Begge brukes til appens funksjoner, er ikke knyttet til identiteten din, og brukes ikke til sporing.
- Posisjon: grov eller nøyaktig, bare til appens funksjoner. Ikke knyttet til deg, ikke sporing.
- Ingen sporing, ingen annonser, ingen analyse.

**Merknad til vurderingen (App Review Notes):**
Partee er et sosialt spill for voksne vennegjenger på barrunde. Det trengs ingen innlogging. For å prøve alene: trykk «Jeg er over 18 år», så «Start en ny runde». Skriv et stedsnavn, trykk «Jeg vil legge inn barene selv» og legg inn tre barer. Velg «Én dommer fører alt» og trykk «Start runden». Legg til to spillere, trykk «Start på hull 1», og før tre hull med «Par for resten» og knappen nederst. Premieutdelingen kommer etter siste hull. Appen spør om alder ved første åpning og minner om å drikke med vett.

**Tilgjengelighet (for vurderingen og «Accessibility» i App Store Connect):**
Appen følger «Større tekst» i iOS-innstillingene (opp til dobbel størrelse) og fungerer med VoiceOver: knapper, tavle, scorekort, avstemning og kveldens historie har norske etiketter, og historien kan blas med tastatur. Banekartet på «Rute» er en tegning; samme informasjon står i lista over kartet.

**Pris:** Gratis. **Tilgjengelighet:** Alle land, eller bare Norge hvis du vil starte smått.

**Opphavsrett (Copyright):** «2026» og navnet ditt.

**Innholdsrettigheter:** Svar «Nei» på at appen viser innhold fra tredjeparter. Barnavn og kart kommer fra OpenStreetMap, som er åpne data, og lagbildene tar brukerne selv.

**Kryptering:** Info.plist har allerede `ITSAppUsesNonExemptEncryption = NO`, så spørsmålet om eksport dukker ikke opp ved opplasting.

## Kjøp i appen: temapakkene (fra versjon 1.1)

Lag fem kjøp under **Monetization → In-App Purchases**. Type: **Non-Consumable** (kjøpes én gang, følger Apple-ID-en).

| Produkt-ID | Navn | Pris |
|---|---|---|
| `no.partee.app.pakke.utdrikning` | Utdrikningslag | 79 kr |
| `no.partee.app.pakke.bursdag` | Bursdag | 49 kr |
| `no.partee.app.pakke.guttatur` | Gutta-tur | 49 kr |
| `no.partee.app.pakke.fadder` | Fadderuke | 59 kr |
| `no.partee.app.pakke.noshame` | No Shame | 59 kr |

Beskrivelser (maks 55 tegn):
- Utdrikningslag: «Utfordringer og kåringer om bruden eller brudgommen»
- Bursdag: «Utfordringer og hilsener til bursdagsbarnet»
- Gutta-tur: «Utfordringer for gjengen på tur»
- Fadderuke: «Bli kjent-utfordringer og heiarop for fadderlag»
- No Shame: «Bare de drøyeste utfordringene»

Hvert kjøp trenger et skjermbilde til vurderingen. De ligger i `app/review/iap-utdrikning.png`, `iap-bursdag.png`, `iap-guttatur.png`, `iap-fadder.png` og `iap-noshame.png` (1125 × 2436), og lages på nytt med `node dev/iap-skjermbilder.js`.
Første gang må kjøpene sendes til vurdering sammen med en ny versjon av appen: velg dem under «In-App Purchases» på versjonssiden før du trykker «Add for Review».

Før noe kan selges, må **Paid Applications Agreement** være signert under **Business**, med bankkonto og skatteopplysninger.

Merknad til vurderingen (legg til): «Theme packs are non-consumable in-app purchases. They only change the challenge texts and award titles. No challenge asks anyone to drink more or faster. Restore Purchases is in step 3 of creating a round.»
