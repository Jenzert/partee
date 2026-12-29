// Partee: pubgolf for gjengen. One file, three backends (claude.ai db, Firebase RTDB, this phone).
// Set after first publish so share links and QR codes point at this page inside claude.ai.
const ARTIFACT_URL = "https://claude.ai/artifact/AMnkSoa91Kq831acgToiST";
const CFG = window.PARTEE_CONFIG || {};
const IN_CLAUDE = !!window.claude?.use && !CFG.firebaseUrl;
// v488: inside the iOS app the page lives at capacitor://localhost, so invites point at the public web app instead.
const NATIVE = location.protocol === "capacitor:" || !!window.Capacitor?.isNativePlatform?.();
const WEB_URL = CFG.webUrl || "https://jenzert.github.io/partee/";
// Messenger, Instagram, Snapchat and friends open links in their own browser, which forgets the team if the link is later opened in Safari or Chrome.
const IN_APP = /FBAN|FBAV|FB_IAB|Instagram|Snapchat|Line\/|MicroMessenger|musical_ly|TikTok|LinkedInApp|GSA\//.test(navigator.userAgent);

const PRICE_MODES = {
  billig: { label: "Billig pils", hint: "Bare steder med rimelig pils" },
  blandet: { label: "Blandet", hint: "Noen billige, noen finere" },
  egal: { label: "Bryr oss ikke", hint: "Velg det som passer ruta" },
};
const DRINKS = [["Pils 0,5", 3], ["Cider", 3], ["Shot", 1], ["Vin, glass", 2], ["Drink", 2], ["Husets IPA", 3], ["Pils 0,4", 2], ["Bitter", 3]];
const CHALLENGES = {
  bar: [
    "Bestill drikken på et annet språk enn norsk.",
    "Hele laget skåler med en skål som rimer.",
    "Drikk med motsatt hånd hele hullet.",
    "Bygg et tårn av fem ølbrikker som står i fem sekunder.",
    "Ingen sier «øl» før neste hull. Glipper noen, er den røket.",
    "Hver på laget nynner en sang. Resten må gjette minst én.",
    "Hold en seierstale på 20 sekunder før første slurk.",
    "Lag en 15 sekunders reklamefilm for baren på én mobil.",
    "Ta lagbilde der alle gjør samme grimase.",
    "Snakk bare i spørsmål til glassene er tomme.",
    "Få et annet bord til å skåle med dere.",
    "Poser som et albumcover, ta bildet og gi albumet et navn.",
    "Fortell én vits hver uten at noen på laget ler.",
    "Gjett hva bartenderen selv ville bestilt. Har dere rett, har dere klart den.",
    "Alle bytter navn med den til venstre til neste hull. Bruker noen feil navn, er den røket.",
    "Finn opp et lagrop og rop det før dere går.",
    "Finn ut hva bartenderen heter, og skål for vedkommende.",
    "Lag et dikt på fire linjer om baren og les det høyt.",
    "Alle bytter jakke med noen på laget til neste hull.",
    "To sannheter og en løgn: én sier tre ting om seg selv, resten av laget finner løgnen.",
    "Én på laget beskriver drikken sin som en vinkjenner i 15 sekunder, uten å le.",
    "Alle drikker med lillefingeren ute hele hullet. Glemmer noen den, er den røket.",
    "Bli enige om et nytt ord for «skål». Det er det eneste som gjelder resten av kvelden.",
    "Tegn baren på en serviett, alle på samme, og la den ligge igjen til bartenderen.",
  ],
  vei: [
    "Gå til neste bar i gåsegang.",
    "Ingen får snakke på veien til neste bar.",
    "Ta lagbilde med en statue, skulptur eller kunst på veien.",
    "Syng refrenget på en norsk klassiker i kor på veien.",
    "Lys hverandre opp med mobillykta og ta et dramatisk lagbilde i mørket.",
    "Den første i rekka finner på en måte å gå på. Resten av laget hermer helt til døra.",
    "Finn det best pyntede vinduet på veien og ta lagbilde foran det.",
    "Gjenskap en kjent filmplakat med hele laget og ta bildet.",
    "Ta en selfie der hele laget er i lufta samtidig.",
    "Gi en bygning på veien et nytt navn. Hele laget må bruke navnet resten av kvelden.",
    "Snakk på en annen dialekt hele veien.",
    "Få en forbipasserende til å rope «fore!».",
    "Gå baklengs de siste ti skrittene før døra, med én som går forlengs og loser.",
    "Finn noe som kan være en golfball, og putt den med foten inn i et «hull» på veien.",
    "Få high five av tre fremmede på veien.",
    "Lag en kort lagsang og fremfør den utenfor døra.",
    "Gå i takt hele veien. Én teller, resten følger.",
    "Én er guide og forteller om alt dere går forbi. Det trenger ikke være sant.",
    "Ta lagbilde der dere later som dere holder oppe en lyktestolpe.",
  ],
};
// Christmas mode: the host can switch it on for a December night. Festive challenges weigh double in the draw.
let JUL = false;
const JUL_CHALLENGES = {
  bar: [
    "Syng første vers av en julesang før første slurk.",
    "Mim hva du ønsker deg til jul. Resten av laget gjetter.",
    "Ta et lagbilde som kunne vært julekortet deres i år.",
    "Gjenfortell «Tre nøtter til Askepott» på 30 sekunder, med én setning hver.",
    "Få bartenderen til å ønske dere god jul.",
    "Alle forteller om sin verste julegave. Laget kårer den verste.",
    "Ingen får si «jul» før neste hull. Glipper noen, er den røket.",
    "Lag en nisselue av en serviett til den yngste på laget, og ta bildet.",
  ],
  vei: [
    "Finn noe som glitrer på veien og ta lagbilde med det.",
    "Si «god jul!» til fem fremmede før dere er fremme.",
    "Syng «På låven sitter nissen» i kor på veien.",
    "Ønsk en fremmed god jul på et annet språk.",
    "Gå i rekke som reinsdyr. Den første er Rudolf og leder an.",
    "Bær et usynlig juletre sammen de siste 20 meterne.",
    "Pust ut i kulda samtidig, alle sammen, og ta bilde av frostrøyken.",
    "Ligger det snø: lag snøengler. Ligger det ikke: stå som snøengler med armene ut. Bildet teller.",
  ],
};
const DEFAULT_AWARDS = [
  { title: "Beste lagnavn", bonus: 2 },
  { title: "Beste lagbilde", bonus: 2 },
  { title: "Beste antrekk", bonus: 1 },
  { title: "Beste skål", bonus: 1 },
];
// v618: theme packs. The host buys one in the iPhone app and picks it in the set-up; everyone who joins plays it for free.
// {N} is the person the night is about. A challenge with {N} is only drawn when the host has typed a name.
// "only" packs draw every challenge from the pack; the others mix in a few of the ordinary ones.
let PACK = null, PACK_WHO = "";
const PACKS = {
  utdrikning: {
    title: "Utdrikningslag", icon: "ring", emo: "💍", price: "79 kr", product: "no.partee.app.pakke.utdrikning",
    blurb: "Utfordringer om bruden eller brudgommen, egne kåringer og navnet i premieutdelingen.",
    ask: "Hvem skal giftes?", ph: "Navnet til bruden eller brudgommen",
    name: w => w ? `Utdrikningslaget til ${w}` : "Utdrikningslag",
    awards: [{ title: "Beste antrekk", bonus: 1, emo: "👕" }, { title: "Beste tale til {N}", alt: "Beste bryllupstale", bonus: 2, emo: "🎙️" }],
    ch: {
      bar: [
        "{N} svarer på fem spørsmål om den hen skal gifte seg med. Under tre riktige, og den er røket.",
        "Alle forteller hvordan de møtte {N} første gang. Laget kårer den beste historien.",
        "Få bartenderen til å gi {N} et ekteskapsråd. Laget skriver det ned.",
        "{N} frir til en fremmed, på kne, med en serviettring. Bildet teller.",
        "{N} holder en tale til seg selv om ti år. Ett minutt, ingen pauser.",
        "Få fem fremmede til å skrive en hilsen til {N} på en serviett.",
        "Lag et bryllupsbilde der {N} og en fremmed er brudeparet.",
        "Laget lager en regel for ekteskapet til {N}. {N} må skrive den under.",
      ],
      vei: [
        "Få tre fremmede til å rope «Gratulerer!» til {N}.",
        "Laget går bak {N} som brudefølge og nynner bryllupsmarsjen.",
        "{N} får bare svare «Ja, jeg vil» på alt laget sier på veien.",
        "Finn noe gammelt, noe nytt, noe lånt og noe blått før dere er fremme.",
        "{N} lærer en fremmed brudevals i ti sekunder.",
        "{N} spør en fremmed om veien til nærmeste kirke.",
        "{N} går først og vinker kongelig til alle dere møter.",
        "Ta et bilde av {N} sammen med noe hvitt.",
      ],
    },
  },
  bursdag: {
    title: "Bursdag", icon: "cake", emo: "🎂", price: "49 kr", product: "no.partee.app.pakke.bursdag",
    blurb: "Utfordringer om bursdagsbarnet, en egen regel for kvelden og hilsener fra hele gjengen.",
    ask: "Hvem har bursdag?", ph: "Navnet til bursdagsbarnet",
    name: w => w ? `Bursdagsgolf for ${w}` : "Bursdagsgolf",
    awards: [{ title: "Beste hilsen til {N}", alt: "Beste bursdagshilsen", bonus: 2, emo: "🎁" }, { title: "Beste serviettgave", bonus: 1, emo: "🎀" }],
    ch: {
      bar: [
        "Få hele baren til å synge «Hurra for deg» for {N}.",
        "{N} forteller det pinligste som skjedde i året som gikk. Laget stemmer om det er sant.",
        "Alle sier én ting de har lært av {N}. Ingen får gjenta en annen.",
        "Alle lager en gave til {N} av det som ligger på bordet. {N} kårer den beste.",
        "{N} lager én regel som gjelder for laget resten av kvelden.",
        "Få bartenderen til å gjette hvor gammel {N} blir. Ingen får hjelpe.",
        "Lag et bursdagskort til {N} på en serviett. Alle skriver én linje.",
        "Syng bursdagssangen på et annet språk enn norsk.",
      ],
      vei: [
        "Få en fremmed til å gratulere {N} med dagen.",
        "{N} bestemmer veien til neste bar. Ingen kart.",
        "Hver på laget får ett ord. Sammen blir det en tale til {N} ved neste bar.",
        "Gå to og to foran {N} som livvakter hele veien.",
        "Finn tallet {N} fyller i år et sted på veien og ta bilde av det.",
        "Spør tre fremmede hva {N} bør ønske seg. Den beste ideen vinner.",
        "Alle forteller hva de drev med da de var like gamle som {N}.",
        "Lag et lagrop for bursdagsbarnet og rop det idet dere går inn.",
      ],
    },
  },
  guttatur: {
    title: "Gutta-tur", icon: "backpack", emo: "🎒", price: "49 kr", product: "no.partee.app.pakke.guttatur",
    blurb: "Utfordringer for gjengen på tur: gamle minner, et eget håndtrykk og lagsang.",
    name: () => "Gutta-tur",
    awards: [{ title: "Kveldens tale", bonus: 2, emo: "🎙️" }, { title: "Beste turminne", bonus: 1, emo: "📖" }],
    ch: {
      bar: [
        "Gjenskap et gammelt bilde av gjengen så likt som dere klarer.",
        "Lag et håndtrykk for gjengen. Alle må kunne det før neste hull.",
        "Den som har vært med i gjengen lengst, holder tale for resten.",
        "Lag en sang om turen på melodien til en barnesang, og fremfør den.",
        "Alle bytter en ting med den til venstre og har den resten av kvelden.",
        "Fortell om den beste turen gjengen har hatt. Én setning hver, rundt bordet.",
        "Alle sier ett ord om den til høyre. Ingen får klage.",
        "Kår kveldens kaptein. Kapteinen bestemmer hvem som bestiller ved neste bar.",
      ],
      vei: [
        "Gå i formasjon som et boyband og ta bildet.",
        "Ta et lagbilde der alle hopper samtidig. Prøv til det sitter.",
        "Del laget i to. Første halvdel som får high five av en fremmed, vinner.",
        "Spill av det verste turminnet dere har, på fortauet.",
        "Lag et lagrop på veien og rop det idet dere går inn.",
        "Finn et skilt med et navn som passer på en i gjengen, og ta bilde.",
        "Alle går med hendene i lomma og plystrer den samme sangen.",
        "Be en fremmed ta bilde av gjengen, og still dere opp som et fotballag.",
      ],
    },
  },
  fadder: {
    title: "Fadderuke", icon: "cap", emo: "🎓", price: "59 kr", product: "no.partee.app.pakke.fadder",
    blurb: "Bli kjent-utfordringer for nye studenter, heiarop og kåringer for fadderlagene.",
    name: () => "Fadderpubgolf",
    awards: [{ title: "Beste heiarop", bonus: 2, emo: "📣" }, { title: "Kveldens fadder", bonus: 1, emo: "🎓" }],
    ch: {
      bar: [
        "Alle sier navn, studie og én ting ingen ville gjettet. Laget tester hverandre før dere går.",
        "Finn en på baren som har gått samme studie, og få det beste tipset deres.",
        "Lag et heiarop for linja deres og rop det før dere setter dere.",
        "Fadderen får tre spørsmål fra laget og må svare ærlig.",
        "Lær dere navnene på alle på et annet lag. Ett feil navn, og den er røket.",
        "Ta et lagbilde sammen med et annet lag.",
        "Den som kommer lengst unna, lærer bort et ord på dialekten eller språket sitt.",
        "Lag en reklame for studiet deres på tolv sekunder, og spill den inn.",
      ],
      vei: [
        "Gå i rekke med hendene på skuldrene til den foran. Fadderen leder.",
        "Spør en fremmed om hvor det er billigst å spise i byen.",
        "Finn noe du har felles med den ved siden av før neste hull.",
        "Syng linjesangen. Har dere ingen, lag en.",
        "Ta et lagbilde ved det nærmeste skiltet med navnet på byen eller skolen.",
        "Bytt plass i rekka, så ingen går ved siden av noen de kjente fra før.",
        "Lær en fremmed heiaropet deres.",
        "Alle forteller på ti sekunder hvorfor de valgte akkurat denne byen.",
      ],
    },
  },
  noshame: {
    title: "No Shame", icon: "flame", emo: "🔥", price: "59 kr", product: "no.partee.app.pakke.noshame", only: true,
    blurb: "Bare drøye utfordringer. Har du skam i livet, blir den igjen hjemme.",
    name: () => "No Shame-golf",
    awards: [{ title: "Mest skamløs", bonus: 2, emo: "🔥" }, { title: "Kveldens øyeblikk", bonus: 1, emo: "📸" }],
    ch: {
      bar: [
        "Syng et refreng høyt for hele baren, uten musikk.",
        "Fri til bartenderen. På kne, med ring av serviett.",
        "Les høyt den siste meldingen du sendte. Hele laget hører på.",
        "Vis laget det femtende siste bildet i kamerarullen din.",
        "Dans midt på gulvet i 20 sekunder. Laget filmer.",
        "Rapp om laget ditt i 30 sekunder til noen dere ikke kjenner.",
        "Ring en forelder og fortell om den nye hobbyen din. Laget velger hobbyen.",
        "Laget skriver en melding fra mobilen din til den siste du snakket med. Du kan si nei én gang.",
      ],
      vei: [
        "Gå som på catwalk hele veien. Laget kommenterer som på TV.",
        "Spør tre fremmede om de vil bli med i bandet deres.",
        "Les et kjærlighetsdikt til en lyktestolpe. Laget filmer.",
        "Hele laget fryser i en positur i 30 sekunder midt på fortauet.",
        "Rop «Ja, jeg kommer!» hver gang noen på laget sier navnet ditt, hele veien.",
        "Spør en fremmed om veien til neste bar på så dårlig engelsk du klarer.",
        "Den som taper stein, saks, papir, bærer jakkene til alle til neste bar.",
        "Gi en fremmed et kompliment som er så presist og rart som mulig.",
      ],
    },
  },
};
const packFill = t => t.includes("{N}") ? (PACK_WHO ? t.split("{N}").join(PACK_WHO) : null) : t;
const packPool = want => PACKS[PACK] ? PACKS[PACK].ch[want].map(packFill).filter(Boolean) : [];
// The awards a pack night starts with: the two pack awards take the places of «Beste antrekk» and «Beste skål».
const packAwards = (key, who) => { const p = PACKS[key]; if (!p) return null; return [...DEFAULT_AWARDS.filter(a => a.title === "Beste lagnavn" || a.title === "Beste lagbilde"), ...p.awards.map(a => ({ title: a.title.includes("{N}") ? (who ? a.title.split("{N}").join(who) : a.alt) : a.title, bonus: a.bonus }))]; };
const NAMED_AWARD_EMO = [[/^Beste tale til /, "🎙️"], [/^Beste hilsen til /, "🎁"]];
const AWARD_EMO = new Proxy({ "Beste lagnavn": "🏷️", "Beste lagbilde": "📸", "Beste antrekk": "👕", "Beste skål": "🥂", "Beste dansemove": "🕺", "Beste lagrop": "📣", "Kveldens comeback": "🔥", "Beste historie": "📖", "Mest sjarmerende": "😇", "Beste allsang": "🎤", "Beste julegenser": "🧶", "Kveldens nisse": "🎅", "Beste juletale": "🎙️", "Mest julestemt": "🎄" , ...Object.fromEntries(Object.values(PACKS).flatMap(p => p.awards).flatMap(a => [[a.title, a.emo], ...(a.alt ? [[a.alt, a.emo]] : [])]))
}, { get: (t, k) => t[k] ?? NAMED_AWARD_EMO.find(([re]) => re.test(String(k)))?.[1] }); // pack awards with a name in them
// One-tap ideas for the host's own awards.
const AWARD_IDEAS = ["Beste dansemove", "Beste lagrop", "Kveldens comeback", "Beste historie", "Mest sjarmerende", "Beste allsang"];
// In julemodus these come first.
const JUL_AWARD_IDEAS = ["Beste julegenser", "Kveldens nisse", "Beste juletale", "Mest julestemt"];
const PENALTIES = [
  ["💦", "Søl"], ["🚽", "Do-tur"], ["🤐", "Regelbrudd"],
  ["📱", "Mobilen fram"], ["🙊", "Sa «øl»"], ["🤷", "Annet"],
];
const TEAM_EMOJI = ["🦩", "🐸", "🦊", "🐙", "🦖", "🐝", "🦄", "🐧", "🦀", "🐯", "🦉", "🐳"];
// What a screen reader says for each mascot, instead of reading out the emoji's English name.
const EMOJI_NAME = { "🦩": "Flamingo", "🐸": "Frosk", "🦊": "Rev", "🐙": "Blekksprut", "🦖": "Dinosaur", "🐝": "Bie", "🦄": "Enhjørning", "🐧": "Pingvin", "🦀": "Krabbe", "🐯": "Tiger", "🦉": "Ugle", "🐳": "Hval" };
const TEAM_NAMES = ["Bogeybanden", "Tørste Tees", "Ølbirdiene", "Hole in Wine", "Par-ty People", "Slurk Norris", "Fairway til Baren", "Skumtoppene", "Pilsprinsene", "Glade Greener", "Kaptein Kork", "Putt & Pils", "Caddy Shots", "Bunkerbrødrene", "Tee-totalt", "Albatrøstene"];
// Without teams each player stands on the podium alone: give everyone their own mascot, in join order, so two never share one.
const soloEmoji = (G, name) => { const i = G.players.findIndex(p => p.name === name); return i < 0 ? teamEmoji(name) : TEAM_EMOJI[i % TEAM_EMOJI.length]; };
const teamEmoji = t => { if (!t) return "🙋"; let h = 0; for (const c of t) h = (h * 31 + c.codePointAt(0)) >>> 0; return TEAM_EMOJI[h % TEAM_EMOJI.length]; };
// One referee, teams typed as names: the hash alone can give two teams the same mascot. Walk on to the next free one.
const teamEmojis = names => { const used = new Set(); return names.map(n => { let e = teamEmoji(n); if (n) for (let k = TEAM_EMOJI.indexOf(e), i = 0; used.has(e) && i < TEAM_EMOJI.length; i++) e = TEAM_EMOJI[(k + i + 1) % TEAM_EMOJI.length]; used.add(e); return e; }); };
const pick = (arr, avoid = []) => { const pool = arr.filter(x => !avoid.includes(x)); return (pool.length ? pool : arr)[Math.floor(Math.random() * (pool.length || arr.length))]; };
// Every hole gets one challenge: alternating at the bar and on the way, the last hole always at the bar.
function withChallenges(holes, reroll = -1) {
  // Everything already on the route counts as used, so a reroll never repeats a challenge from a later hole either.
  const used = holes.filter((h, i) => i !== reroll && h.challenge).map(h => h.challenge.text);
  return holes.map((h, i) => {
    const want = i === holes.length - 1 ? "bar" : (i % 2 ? "vei" : "bar");
    let c = h.challenge;
    // A challenge someone wrote themselves stays put when bars move; only the last bar has to keep it on the bar.
    if (c?.custom && i !== reroll) { c = i === holes.length - 1 && c.type === "vei" ? { ...c, type: "bar" } : c; used.push(c.text); return { ...h, challenge: c }; }
    // v464: in julemodus two of every three holes get a Christmas challenge for sure (while unused ones last), the third may be any.
    const julLeft = JUL_CHALLENGES[want].filter(t => !used.includes(t) && t !== c?.text);
    // v618: a theme pack works the same way; a pack marked «only» never falls back to the ordinary challenges.
    const pp = packPool(want), packLeft = pp.filter(t => !used.includes(t) && t !== c?.text);
    if (i === reroll || !c || c.type !== want) c = { type: want, text: pick(pp.length ? (PACKS[PACK].only ? pp : i % 3 !== 2 && packLeft.length ? packLeft : [...pp, ...pp, ...CHALLENGES[want]]) : JUL ? (i % 3 !== 2 && julLeft.length ? julLeft : [...JUL_CHALLENGES[want], ...JUL_CHALLENGES[want], ...CHALLENGES[want]]) : CHALLENGES[want], [...used, c?.text]) };
    used.push(c.text);
    return { ...h, challenge: c };
  });
}

/* ---------- helpers ---------- */
const app = document.getElementById("app");
const barEl = document.getElementById("bar");
const tabsEl = document.getElementById("tabs");
const ctaEl = document.getElementById("ctabar");
const ICON = {
  // v632: line icons for the host's way to a round, in place of emoji (pictures you draw, not ones the phone picks)
  pint: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 7.5h9.5L14.4 21H7.1z"/><path d="M15.4 10h1.9a2 2 0 012 2v2.6a2 2 0 01-2 2h-2.3"/><path d="M5.6 7.5a2.3 2.3 0 012.6-3.3 2.8 2.8 0 015 0 2.3 2.3 0 012.6 3.3"/><path d="M9.3 11.5v6M12.2 11.5v6"/></g></svg>',
  cocktail: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16l-8 8.5z"/><path d="M12 14.5V21M8 21h8M7 9.2h10"/><path d="M15.5 6l2.8-3.2"/><circle cx="18.8" cy="5.6" r="1.6"/></g></svg>',
  bubbly: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M5.2 4.5h4.6l-.3 6a2 2 0 01-4 0z" transform="rotate(-12 7.5 12)"/><path d="M7.5 12.5v7M5.5 20.5h4" transform="rotate(-12 7.5 12)"/><path d="M14.2 4.5h4.6l-.3 6a2 2 0 01-4 0z" transform="rotate(12 16.5 12)"/><path d="M16.5 12.5v7M14.5 20.5h4" transform="rotate(12 16.5 12)"/><path d="M12 2.2v1.8M10 3l.8 1M14 3l-.8 1"/></g></svg>',
  sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.3M12 19.2v2.3M2.5 12h2.3M19.2 12h2.3M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6"/></g></svg>',
  map: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M9 4.5L3.5 6.5v13L9 17.5l6 2 5.5-2v-13L15 6.5z"/><path d="M9 4.5v13M15 6.5v13"/></g></svg>',
  dice: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3.5" fill="none" stroke="currentColor" stroke-width="1.9"/><g fill="currentColor"><circle cx="8.6" cy="8.6" r="1.4"/><circle cx="15.4" cy="15.4" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="15.4" cy="8.6" r="1.4"/><circle cx="8.6" cy="15.4" r="1.4"/></g></svg>',
  pen: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 19.5l1-4L16 5a2.1 2.1 0 013 3L8.5 18.5z"/><path d="M14 7l3 3"/></g></svg>',
  phone: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><rect x="6.5" y="2.5" width="11" height="19" rx="2.6"/><path d="M10.5 18.3h3"/></g></svg>',
  clipboard: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="4.5" width="14" height="17" rx="2.2"/><path d="M9 4.5V3.2h6v1.3M9 3.2h6v2.6H9z"/><path d="M8.5 11l1.4 1.4 2.6-2.6M8.5 16.2l1.4 1.4 2.6-2.6M14.5 11.5h2M14.5 16.7h2"/></g></svg>',
  tree: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.8l4 5h-2l4.2 5.2h-2.4L20 18.5H4l4.2-5.5H5.8L10 7.8H8z"/><path d="M12 18.5v3"/></g></svg>',
  camera: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><path d="M3.5 8.5a2 2 0 012-2h2.3l1.6-2.2h5.2l1.6 2.2h2.3a2 2 0 012 2v9.5a2 2 0 01-2 2h-13a2 2 0 01-2-2z"/><circle cx="12" cy="13" r="3.8"/></g></svg>',
  walk: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="13" cy="4.5" r="1.9"/><path d="M10.5 21l2-6.2 2.7 2.5V21M12.5 14.8l.9-5.6M13.4 9.2l-3.4 1.6-1.3 3.4M13.4 9.2l2 3.2 3 1"/></g></svg>',
  hole: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M8 20V3.5l10 4-10 4"/><ellipse cx="9" cy="20" rx="5" ry="1.4"/></g></svg>',
  back: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  share: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V4M7.5 8.5L12 4l4.5 4.5M5 13v5.5A1.5 1.5 0 006.5 20h11a1.5 1.5 0 001.5-1.5V13" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  flag: '<svg viewBox="0 0 30 34" aria-hidden="true"><ellipse cx="13" cy="30" rx="9" ry="2.6" fill="#e0ae35"/><path d="M11 30V4" stroke="#fbf3dc" stroke-width="2.6" stroke-linecap="round"/><path d="M11 4l14 5.5L11 15z" fill="#cf4630"/></svg>',
  pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  // v618: the theme packs
  ring: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="15" r="6"/><path d="M9.5 9.6L8 6.5 10 4h4l2 2.5-1.5 3.1"/><path d="M10 4l2 2.5L14 4"/></g></svg>',
  cake: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20.5h16"/><path d="M5.5 20.5v-6.5h13v6.5"/><path d="M5.5 16.5c1.5 1 3 1 4.3 0s2.9-1 4.3 0 3 1 4.4 0"/><path d="M9 14v-3M15 14v-3"/><path d="M9 8.3c-.8-.8-.4-1.8 0-2.8.4 1 .8 2 0 2.8zM15 8.3c-.8-.8-.4-1.8 0-2.8.4 1 .8 2 0 2.8z"/></g></svg>',
  backpack: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 9a5 5 0 0110 0v10.5a1.5 1.5 0 01-1.5 1.5h-7A1.5 1.5 0 017 19.5z"/><path d="M10 4.4V3.5h4v.9"/><path d="M9.5 13.5h5v4h-5z"/><path d="M7 12H5.5v6H7M17 12h1.5v6H17"/></g></svg>',
  cap: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 9.5L12 5l9.5 4.5L12 14z"/><path d="M6.5 11.5v4c1.5 1.6 3.4 2.4 5.5 2.4s4-.8 5.5-2.4v-4"/><path d="M21.5 9.5v5"/></g></svg>',
  flame: '<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21c-3.9 0-6.5-2.7-6.5-6.2 0-3.4 2.3-5.3 3.6-7.8.4 1.6 1 2.6 2 3.2.3-2.9 1.4-5.6 3.7-7.2-.3 3 .9 4.8 2.2 6.6 1.1 1.5 1.5 3 1.5 5.2 0 3.5-2.6 6.2-6.5 6.2z"/><path d="M12 21c-1.7 0-2.8-1.2-2.8-2.8 0-1.7 1.4-2.6 2.1-4 .9 1 3.5 2.3 3.5 4 0 1.6-1.1 2.8-2.8 2.8z"/></g></svg>',
};
function setBar({ title = "", sub = "", back = null, right = "", step = "" } = {}) {
  const lead = back ? `<button class="iconbtn" id="barback" aria-label="Tilbake">${ICON.back}</button>` : `<span class="logo">${ICON.flag}</span>`;
  const mid = title ? `<div class="bartitle"><strong>${esc(title)}</strong>${sub ? `<span>${esc(sub)}</span>` : ""}</div>` : `<div class="bartitle"><span class="brand">Partee</span><span class="club">Golf- &amp; pilsklubb</span></div>`;
  barEl.innerHTML = lead + mid + `<div class="barright">${step ? `<div class="steps" aria-label="Steg ${step} av 3">${[1, 2, 3].map(k => `<i class="${k <= step ? "on" : ""}${k === step && step > (setBar.step || 0) ? " grow" : ""}"></i>`).join("")}</div>` : right}</div>`;
  setBar.step = step || 0; // a step forward fills its pill from the left; going back just drops it
  setBar.back = back; // the phone's own back button runs the same step back (see the popstate guard)
  if (back) document.getElementById("barback").onclick = back;
}
function setCta(html, above = false) { ctaEl.hidden = !html; ctaEl.innerHTML = html || ""; ctaEl.classList.toggle("above", !!html && above); }
const MASCOT = `<svg class="mascot" viewBox="0 0 120 132" aria-hidden="true">
  <ellipse cx="60" cy="125" rx="32" ry="5" fill="#16291f" opacity=".12"/>
  
  <circle cx="58" cy="72" r="44" fill="#fff" stroke="#16291f" stroke-width="3"/>
  <g fill="#ece4cf"><circle cx="34" cy="52" r="4"/><circle cx="46" cy="40" r="3.5"/><circle cx="78" cy="44" r="4"/><circle cx="88" cy="60" r="3.5"/><circle cx="30" cy="70" r="3"/><circle cx="84" cy="96" r="3.5"/><circle cx="40" cy="98" r="3"/><circle cx="64" cy="106" r="3.5"/></g>
  <path d="M20 52c4-22 30-30 50-24 12 3 20 10 22 20-20-6-52-6-72 4z" fill="#1f6b45" stroke="#16291f" stroke-width="3" stroke-linejoin="round"/><path d="M84 46c10 1 17 4 20 9-8 2-16 1-22-2z" fill="#123f29" stroke="#16291f" stroke-width="3" stroke-linejoin="round"/><path d="M30 40l42 4M24 48l58 1" stroke="#e0ae35" stroke-width="1.6" opacity=".7"/><circle cx="54" cy="28" r="3.5" fill="#e0ae35" stroke="#16291f" stroke-width="2"/>
  <ellipse cx="46" cy="70" rx="4.5" ry="6.5" fill="#16291f"/><ellipse cx="70" cy="70" rx="4.5" ry="6.5" fill="#16291f"/>
  <circle cx="47.5" cy="67.5" r="1.6" fill="#fff"/><circle cx="71.5" cy="67.5" r="1.6" fill="#fff"/>
  <circle cx="37" cy="84" r="5.5" fill="#cf4630" opacity=".45"/><circle cx="80" cy="84" r="5.5" fill="#cf4630" opacity=".45"/>
  <path d="M49 85q9 10 18 0" fill="none" stroke="#16291f" stroke-width="3" stroke-linecap="round"/>
  <g transform="rotate(14 100 92)"><path d="M92 78h17l-2 26h-13z" fill="#e9bb45" stroke="#16291f" stroke-width="2.6" stroke-linejoin="round"/><path d="M90 79c-2-6 4-9 7-6 2-5 9-5 11 0 4-2 7 2 4 6z" fill="#fff" stroke="#16291f" stroke-width="2.4" stroke-linejoin="round"/></g>
  <path d="M94 96q-6 2-10-2" fill="none" stroke="#16291f" stroke-width="3" stroke-linecap="round"/>
</svg>`;
// Golf words for how a hole went, relative to par.
function golfTerm(diff, strokes) {
  if (strokes === 1) return ["Hole in one!", "Hele drikken i én slurk"];
  return ({ "-3": ["Albatross!", "3 under par"], "-2": ["Eagle!", "2 under par"], "-1": ["Birdie!", "1 under par"], "0": ["Par!", "Helt etter boka"], "1": ["Bogey", "1 over par"], "2": ["Dobbel bogey", "2 over par"] })[String(diff)] || (diff < 0 ? ["Rått!", Math.abs(diff) + " under par"] : ["Au.", diff + " over par"]);
}
function showTerm(diff, strokes, who = "") {
  document.querySelectorAll(".golfterm").forEach(e => e.remove());
  const [t, sub] = golfTerm(diff, strokes), el = document.createElement("div");
  el.className = "golfterm"; el.innerHTML = `${esc(t)}<small>${esc(who ? who + " · " + sub : sub)}</small>`;
  el.setAttribute("aria-hidden", "true"); document.body.appendChild(el); setTimeout(() => el.remove(), 1400);
  if (typeof announce === "function") announce(`${t.replace("!", "")}. ${who ? who + ", " : ""}${sub}.`); // the stamp is gone in a second; a screen reader hears it instead
  if (diff < 0) confetti();
}
// Leaving a screen sweeps its confetti away with it.
function stopConfetti() { confetti.gen = (confetti.gen || 0) + 1; const c = document.getElementById("confetti"); if (c) { c.getContext("2d").clearRect(0, 0, c.width, c.height); c.hidden = true; } }
function confetti(n = 90) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const c = document.getElementById("confetti"), ctx = c.getContext("2d"); c.hidden = false;
  const W = c.width = innerWidth, H = c.height = innerHeight, cols = JUL ? ["#c8102e", "#1f6b45", "#fbf3dc", "#e0ae35", "#c8102e", "#0f4d2c"] : ["#e0ae35", "#cf4630", "#1f6b45", "#fbf3dc", "#7fb3c8", "#e6a49c", "#b7cb67"];
  const ps = Array.from({ length: n }, () => ({ x: W / 2 + (Math.random() - .5) * 80, y: H * .42, vx: (Math.random() - .5) * 11, vy: -Math.random() * 12 - 4, r: Math.random() * 6 + 4, a: Math.random() * 6, va: (Math.random() - .5) * .3, c: cols[Math.floor(Math.random() * cols.length)] }));
  let f = 0; const gen = confetti.gen = (confetti.gen || 0) + 1;
  (function tick() {
    ctx.clearRect(0, 0, W, H);
    if (gen !== confetti.gen) return; // a newer burst took over, or the screen changed
    ps.forEach(p => { p.vy += .35; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.a += p.va; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a); ctx.fillStyle = p.c; ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); ctx.restore(); });
    if (++f < 110) requestAnimationFrame(tick); else { ctx.clearRect(0, 0, W, H); c.hidden = true; }
  })();
}
// Emoji that float up from the bottom: a cheer from another team, a spill, a birdie.
const floatLayer = () => document.getElementById("floats") || document.body.appendChild(Object.assign(document.createElement("div"), { id: "floats" }));
function floatEmoji(e, n = 12) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let k = 0; k < n; k++) {
    const s = document.createElement("span"); s.className = "floater"; s.textContent = e;
    s.style.left = (6 + Math.random() * 84) + "vw"; s.style.fontSize = (1.6 + Math.random() * 1.6) + "rem";
    s.style.animationDelay = (Math.random() * .5) + "s"; s.style.setProperty("--dx", ((Math.random() - .5) * 80) + "px");
    floatLayer().appendChild(s); setTimeout(() => s.remove(), 2600);
  }
}
const coldStart = { done: false };
// v491: in the iOS app buzz() becomes real haptics (iPhones ignore navigator.vibrate). A short tap is light, a longer one medium,
// and a pattern (a celebration) is the success feedback. Without the plugin it falls back to the old vibrate.
const HAPTICS = () => window.Capacitor?.Plugins?.Haptics;
const buzz = (ms = 8) => { try { const h = NATIVE && HAPTICS(); if (h) { Promise.resolve(Array.isArray(ms) || ms >= 100 ? h.notification({ type: "SUCCESS" }) : h.impact({ style: ms <= 15 ? "LIGHT" : ms <= 45 ? "MEDIUM" : "HEAVY" })).catch(() => {}); return; } if (navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(ms); } catch {} };
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ALPHA = "abcdefghjkmnpqrstuvwxyz23456789";
const uid = (n = 6) => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => ALPHA[b % 31]).join("");
const CODE_ALPHA = "abcdefghjkmnprstuvwxyz"; // letters only: easy to read out loud in a noisy bar
// Date formatters are slow to build (the first one loads locale data), so each is made once and reused.
const NB_FMT = {};
const nbDate = (t, opts) => { const k = JSON.stringify(opts); return (NB_FMT[k] ||= new Intl.DateTimeFormat("nb-NO", opts)).format(new Date(t)); };
const NB_DAY = { weekday: "long", day: "numeric", month: "long" }, NB_HM = { hour: "2-digit", minute: "2-digit" }, NB_DM = { day: "numeric", month: "short" }; // list dates never break as "4." / "des."
// Build the common ones while the phone is idle, so the first board render does not pay for it.
// v474: older iPhones (iOS 15) have no canvas roundRect; the share picture draws with it, so give it a plain version.
if (window.CanvasRenderingContext2D && !CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
  r = Math.max(0, Math.min(+(Array.isArray(r) ? r[0] : r) || 0, Math.abs(w) / 2, Math.abs(h) / 2));
  this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath();
};
(window.requestIdleCallback || setTimeout)(() => { nbDate(0, NB_DAY); nbDate(0, NB_HM); });
const gameCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), b => CODE_ALPHA[b % CODE_ALPHA.length]).join("");
let seq = 0;
const sortKey = () => Date.now().toString(36).padStart(9, "0") + (seq++ % 1296).toString(36).padStart(2, "0") + uid(3);
const ls = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { v === null || v === undefined ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)); } catch {} },
  // v409: typed reads, so a value damaged by an old version or a hand edit gives the default instead of a crash.
  obj(k) { const v = ls.get(k, null); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; },
  str(k) { const v = ls.get(k, null); return typeof v === "string" && v ? v : null; },
};
const DEV = ls.str("pubgolf.dev") || (() => { const d = uid(8); ls.set("pubgolf.dev", d); return d; })();
let toastTimer;
// A number that changed since the last render rolls in from the side it moved toward instead of just swapping.
function tickNums() {
  const prev = view.nums, now = {}, val = t => t === "E" ? 0 : parseFloat(t.replace("−", "-").replace(",", "."));
  const at = view.numAt ||= {}, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  app.querySelectorAll("[data-nk]").forEach(el => { const k = el.dataset.nk, t = el.textContent.trim(); now[k] = t;
    if (still) return;
    if (prev && prev[k] !== undefined && prev[k] !== t) { const a = val(prev[k]), b = val(t); at[k] = { c: Number.isFinite(a) && Number.isFinite(b) && b < a ? "tickdn" : "tickup", t: Date.now() }; }
    const r = at[k], age = r ? Date.now() - r.t : 1e9; // a redraw right after (sync echo) carries the roll on instead of restarting it
    if (age < 450) { el.style.animationDelay = `-${age}ms`; el.classList.add(r.c); } });
  view.nums = now;
}
// The club paper shouldn't read like a log: the same event gets a few ways of saying it.
const oneOf = a => a[Math.floor(Math.random() * a.length)];
// A tap redraws the row at once, which threw away the button's :active press before it showed. Remember what was
// pressed and give the redrawn button the same squeeze, carried on from where it was.
const PRESS_SEL = "[data-rs],[data-rch],[data-rpen],[data-rpar],[data-rteamch],#finish,#arrived";
document.addEventListener("pointerdown", e => { const b = e.target.closest?.(PRESS_SEL); if (!b) return;
  const a = [...b.attributes].filter(x => x.name.startsWith("data-") || x.name === "id").map(x => `[${x.name}="${CSS.escape(x.value)}"]`).join("");
  view.press = { sel: a, at: Date.now() }; }, true);
function pressEcho() {
  const p = view.press; if (!p) return; const age = Date.now() - p.at; if (age > 260) return;
  const b = app.querySelector(p.sel) || document.querySelector("#ctabar " + p.sel); if (!b) return;
  b.style.animationDelay = `-${age}ms`; b.classList.add("hit");
}
function toast(msg, emo = "", kind = "") {
  const t = document.getElementById("toast"); t.classList.toggle("cheer", kind === "cheer");
  t.innerHTML = (emo ? `<span class="temo" aria-hidden="true">${esc(emo)}</span>` : "") + `<span>${esc(msg)}</span>`; t.hidden = false;
  t.classList.remove("in"); void t.offsetWidth; t.classList.add("in");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), Math.min(6500, Math.max(2800, 1200 + msg.length * 50))); // long messages stay long enough to read
  toast.at = Date.now();
}
// A toast never blocks a button: taps go through it, and the first tap after it has been read slides it away.
document.addEventListener("pointerdown", () => { const t = document.getElementById("toast"); if (t && !t.hidden && Date.now() - (toast.at || 0) > 700) { t.classList.add("out"); setTimeout(() => { t.hidden = true; t.classList.remove("out"); }, 180); clearTimeout(toastTimer); } }, { passive: true, capture: true });
// «Jens», «Jens og Ola», «Jens, Ola og Mia»: names the way you say them out loud.
const listNames = a => a.length < 2 ? (a[0] || "") : a.slice(0, -1).join(", ") + " og " + a[a.length - 1];
// v443: once the missing sips are in, the «X mangler» warning has nothing left to say.
function dropMissingToast() { const t = document.getElementById("toast"); if (t && !t.hidden && /mangler/.test(t.textContent) && /Trykk igjen/.test(t.textContent)) toastHide(); }
function toastHide() { clearTimeout(toastTimer); const t = document.getElementById("toast"); if (t) t.hidden = true; }
function km(a, b) {
  const R = 6371, r = x => x * Math.PI / 180;
  const dLat = r(b.lat - a.lat), dLon = r(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const TILTS = [-1.1, .8, -.5, 1.2, -.9, .4, 1, -.7];
const NOTE_COLORS = ["lime", "sky", "coral", "sun", "pink", "mint"];
const tint = k => `var(--t-${NOTE_COLORS[((k % 6) + 6) % 6]})`;
const pinStyle = i => `--tilt:${(TILTS[i % TILTS.length] * .6).toFixed(2)}deg;--nc:${tint(i)}`;
const stamped = new Set(); // animate a check only the first time this view shows it
function checkMark(key) {
  const fresh = !stamped.has(key); stamped.add(key);
  return `<span class="check ${fresh ? "fresh" : ""}" role="img" aria-label="Ferdig"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13.5c2 1 4 3.4 5.6 5.6C12.5 13 16 8.2 20.5 4.5" stroke="currentColor" stroke-width="3.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;
}
const hasPos = h => Number.isFinite(h?.lat) && Number.isFinite(h?.lon);
const walkMin = d => Math.max(1, Math.round(d * 1.3 / 5 * 60)); // 5 km/h, 30 % omvei
const fmtKm = d => { const m = Math.round(d * 100) * 10; return m < 1000 ? m + " m" : (m / 1000).toFixed(1).replace(".", ",") + " km"; }; // 998 m reads "1,0 km", not "1000 m"
const fmtPar = n => n === 0 ? "E" : (n > 0 ? "+" + n : "−" + Math.abs(n));
const parWords = (v, f = fmtAvg) => { const t = f(v); return t === "E" ? "på par" : t + " mot par"; };
const fmtAvg = v => Math.abs(v) < .05 ? "E" : (v > 0 ? "+" : "−") + (Math.abs(v) % 1 < .05 ? Math.abs(v).toFixed(0) : Math.abs(v).toFixed(1).replace(".", ","));
const parClass = n => n < -0.04 ? "under" : n > 0.04 ? "over" : "";
const ago = t => { const s = (Date.now() - t) / 1000; return s < 45 ? "nå" : s < 3600 ? Math.round(s / 60) + " min" : Math.round(s / 3600) + " t"; };
// A bar with no coordinates and no address is searched near the round's area, not anywhere in the world.
const placeQ = h => hasPos(h) ? `${h.lat},${h.lon}` : [h.name, h.address || (typeof data !== "undefined" && data.G?.meta?.area) || ""].filter(Boolean).join(", ");
const mapsSearch = h => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(placeQ(h));
function mapsRoute(holes) {
  if (holes.length < 2) return holes[0] ? mapsSearch(holes[0]) : "#";
  const hs = holes.slice(0, 10); // Google tar maks 8–9 mellomstopp i lenker
  const u = new URL("https://www.google.com/maps/dir/");
  u.searchParams.set("api", "1"); u.searchParams.set("travelmode", "walking");
  u.searchParams.set("origin", placeQ(hs[0])); u.searchParams.set("destination", placeQ(hs[hs.length - 1]));
  if (hs.length > 2) u.searchParams.set("waypoints", hs.slice(1, -1).map(placeQ).join("|"));
  return u.toString();
}
// Order stops into a short walking path: nearest neighbour from an endpoint, then 2-opt.
function orderRoute(stops) {
  const pts = stops.filter(hasPos), rest = stops.filter(s => !hasPos(s));
  if (pts.length < 3) return [...pts, ...rest];
  const c = { lat: pts.reduce((s, p) => s + p.lat, 0) / pts.length, lon: pts.reduce((s, p) => s + p.lon, 0) / pts.length };
  let start = pts.reduce((a, p) => km(p, c) > km(a, c) ? p : a, pts[0]);
  const left = pts.filter(p => p !== start), path = [start];
  while (left.length) {
    const last = path[path.length - 1];
    let bi = 0; left.forEach((p, i) => { if (km(last, p) < km(last, left[bi])) bi = i; });
    path.push(left.splice(bi, 1)[0]);
  }
  const len = p => p.slice(1).reduce((s, x, i) => s + km(p[i], x), 0);
  let improved = true, guard = 0;
  while (improved && guard++ < 50) {
    improved = false;
    for (let i = 1; i < path.length - 1; i++) for (let j = i + 1; j < path.length; j++) {
      const np = [...path.slice(0, i), ...path.slice(i, j + 1).reverse(), ...path.slice(j + 1)];
      if (len(np) + 1e-9 < len(path)) { path.splice(0, path.length, ...np); improved = true; }
    }
  }
  return [...path, ...rest];
}
const routeKm = holes => holes.slice(1).reduce((s, h, i) => hasPos(h) && hasPos(holes[i]) ? s + km(holes[i], h) : s, 0);
function withDrinks(holes, priceMode) {
  return withChallenges(holes.map((h, i) => {
    const [drink, par] = priceMode === "billig" ? ["Billigste pils", 3] : DRINKS[i % DRINKS.length];
    return { ...h, drink: h.drink || drink, par: Number.isFinite(h.par) ? h.par : par };
  }));
}
function shareLink(gid) {
  if (IN_CLAUDE) return ARTIFACT_URL + "#g-" + gid;
  if (NATIVE) return WEB_URL + "#g-" + gid;
  return location.origin + location.pathname + "#g-" + gid;
}
function qrSvg(text, cell = 5) {
  if (!window.qrcode) return "";
  try { const q = qrcode(0, "M"); q.addData(text); q.make(); return q.createSvgTag(cell, 0); } catch { return ""; }
}
// The invite for the group chat: what, where, when, and the code, so it reads well even without the link preview.
async function shareGame(gid, name, meta = {}) {
  track("inviter");
  const url = shareLink(gid), n = (meta.holes || []).length;
  const when = meta.startAt && meta.startAt > Date.now() ? ` Første tee kl. ${new Date(meta.startAt).toLocaleTimeString("nb-NO", { hour: "2-digit", minute: "2-digit" })}.` : "";
  const text = `${meta.jul ? "🎄 Bli med på julepubgolf" : "⛳ Bli med på pubgolf"}: ${name || "Pubgolf"}!${n ? ` ${n} hull${meta.area ? " på " + meta.area : ""}.` : ""}${when} Kode: ${gid.toUpperCase()}`;
  if (navigator.share && !IN_CLAUDE) { try { await navigator.share({ title: name || "Pubgolf", text, url }); return; } catch (e) { if (e?.name === "AbortError") return; } }
  try { await navigator.clipboard.writeText(text + "\n" + url); toast("Invitasjonen er kopiert. Lim den inn i gruppechatten.", "🔗"); }
  catch { // v467: in-app browsers (Instagram, Messenger) often refuse both; give the text to copy by hand instead of just the code
    if (typeof openSheet !== "function") return toast("Kode: " + gid.toUpperCase());
    openSheet(`<span class="label">Kopier invitasjonen</span><p class="small muted">Mobilen lot oss ikke kopiere. Trykk lenge i feltet og velg «Kopier».</p>
      <textarea class="invtext" readonly rows="4" aria-label="Invitasjonen">${esc(text + "\n" + url)}</textarea><p class="small">Eller gi dem koden: <strong class="nw">${esc(gid.toUpperCase())}</strong></p>`,
      el => { const ta = el.querySelector(".invtext"); ta.addEventListener("focus", () => ta.select()); setTimeout(() => { try { ta.focus({ preventScroll: true }); ta.select(); } catch {} }, 60); });
  }
}
