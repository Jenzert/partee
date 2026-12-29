# Partee 1.2: «Nytt i denne versjonen»

Utkast. Teksten under streken limes inn i App Store Connect under «Nytt i denne versjonen».

---

Nytt i Partee:

• Utfordre andre på ruta. Del ruta dere spilte, så kan andre spille de samme barene og prøve å slå dere på topplista.
• Lenker til en runde eller en rute åpner nå rett i appen.
• Spill igjen. Etter en runde kan dere starte samme rute på nytt fra forsiden, med nye utfordringer.
• Premieutdelingen venter til alle lagene har stemt, så vinneren som blir kåret, er den som står.
• Er en bar stengt og dere bytter, teller runden fortsatt på rutas toppliste.
• Dårlig dekning på puben? Det dere fører, blir lagret og sendt når nettet er tilbake.
• Ryddigere design med nye ikoner, og slurkeknappene står rett under hullet.

---

Hvis temapakkene (PR #1) kommer med i samme versjon, legg denne linjen øverst:

• Temapakker for kvelden: utdrikningslag, bursdag, gutta-tur, fadderuke og No Shame. Verten kjøper pakken, og alle andre spiller gratis.

## Før bygget (på Macen)

1. `git pull`, og så `npm install` i `app/`. Appen har fått en ny plugin, @capacitor/app, som tar imot lenker.
2. `node build.js`, og så `npx cap sync ios` i `app/`.
3. Versjonen er satt til 1.2 i Xcode-prosjektet. Husk å øke byggnummeret.
4. Firebase-reglene er ikke endret siden 1.1. Ingenting å lime inn.
