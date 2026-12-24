import type { Locale } from './locales'

export * from './locales'

/**
 * UI strings, one typed object per locale. English defines the shape; `fr` and
 * `nl` are annotated with it, so a missing or stray key is a type error rather
 * than a blank on the page. Roughly thirty strings — see CLAUDE.md for why this
 * is not a library.
 */
const en = {
  name: 'Sebastien Pinchetti',
  role: 'Software developer',
  // The front page's one sentence, and the world's flat page's.
  bio: "Based in Brussels, Belgium, I design and build mobile, desktop and web apps, from the first sketch to the app store.",
  homeTitle: "Software developer in Brussels",
  homeDescription: "Software developer in Brussels, Belgium. I design and build mobile, desktop and web apps, from the first sketch to the app store.",
  // The front page's link into the world.
  exploreWorld: '3D world',

  skipToContent: 'Skip to the case studies',
  navHome: 'Home',
  navWork: 'Work',
  languages: 'Language',
  // The menu button's accessible name. The same word in all three, which is
  // why it is the one string here nobody has to review.
  menu: 'Menu',
  // The sun and moon beside it. A toggle's label stays put, as the sound's does.
  lightMode: 'Light mode',

  homeWorkHeading: 'Selected work',
  workTitle: 'Work',
  // The titles in a search result and a browser tab, which the headings above
  // are too short for.
  workPageTitle: 'Apps, tools and websites by Sebastien Pinchetti',
  worldPageTitle: 'Explore my work in 3D — Sebastien Pinchetti',
  workIntro: "What I've built. For most, what I chose, what I rejected and what it cost; where the code isn't public, what the thing does.",
  workDescription: "Apps and developer tools: private photo search, a piano tutor, electrical diagrams, a Scrabble analyser, a VS Code extension, a RAG chatbot and more.",
  worldDescription: "Surf, sail or fly between islands in your browser. Each one is a project: an iceberg, a piano you ride on, a staircase of filing drawers.",

  readCaseStudy: 'Read the case study',
  // The two ways out of a case study opened from the world, and both of them
  // are the same door. Two labels rather than one written twice: a cross and an
  // arrow at opposite ends of the same edge are a choice, and a screen reader
  // reading one name for both would announce a duplicate instead.
  closeStudy: 'Close the case study',
  backToWorld: 'Back to the world',
  backToWork: 'All work',
  related: 'Read next',
  labelYear: 'Year',
  labelStack: 'Stack',
  // First in the list wherever it appears: of the links off a case study,
  // the one that runs is worth more than the one that reads.
  linkDemo: 'Run the demo',
  linkSite: 'Visit the site',
  linkRepo: 'View the source',
  linkPlay: 'Get it on Google Play',
  linkAppStore: 'Get it on the App Store',
  linkMarketplace: 'Get it on the VS Code Marketplace',
  linkPrivacy: 'Privacy policy',
  linkSupport: 'Support',
  noLink: 'Not deployed — the write-up is the artefact.',

  // The world's only string. `useInput` reads physical key codes, so the keys
  // named here are the ones under the same fingers on any layout — which is why
  // the French line says ZQSD and means the same three keys.
  worldControls: 'WASD or arrows to fly · space to rise · shift to boost',
  // The same sentence for a thumb (Phase 6), and one control shorter. Boost is
  // the only one that needs no telling — it is the drag continued, and pushing
  // further has already made the ship faster before it makes it boost. Naming
  // it cost a third line of the hint in Dutch on a small phone, which is a
  // worse trade than leaving the one gesture that teaches itself unsaid.
  //
  // Nothing here names a control drawn on the screen either, because none of
  // them is: the stick is measured from wherever the finger went down, so there
  // is no ring to aim at and nothing to put a label on.
  worldControlsTouch: 'Drag to fly · two fingers to rise',
  // And the same two for the boat, which has no rise: it floats, so Space and
  // the second finger do nothing and are not named. Shorter on purpose.
  worldControlsBoat: 'WASD or arrows to sail · shift for full sail',
  worldControlsBoatTouch: 'Drag to sail',
  // And the surfer's, which is the only one of the three back to naming Space.
  // Not the saucer's rise — a held climb to a ceiling — but a jump, because he
  // is a person and not a hull, and he does it on the water and on the sand
  // alike. "Charge" rather than "boost" or "full sail": it is the word for
  // taking a wave hard, and it is what shift does to a craft this light.
  worldControlsSurfer: 'WASD or arrows to surf · space to jump, again in the air for a trick · shift to charge',
  // On a phone a tap is the jump — a second finger while one steers, or one
  // finger alone — and in the air a tap is a trick and a flick picks which.
  worldControlsSurferTouch: 'Drag to surf · tap to jump, tap or flick in the air for a trick',
  // A toggle button's label stays put and `aria-pressed` carries the state, so
  // this is one word rather than an on and an off in three languages.
  // The map's accessible name. It replaced the world's project list, so it
  // is a landmark for a screen reader rather than decoration.
  worldMap: 'Map of the world',
  islandsSeen: 'Islands visited',
  allSeen: 'You have visited every island. Thank you for looking.',
  savePhoto: 'Save your photo',
  slalom: 'Slalom',
  slalomMissed: 'Missed',
  slalomBest: 'Best',
  slalomRecord: 'New best',
  barrel: 'In the barrel',
  wipeout: 'Wipeout',
  sound: 'Sound',
  soundNudge: 'Better with sound',
  dismiss: 'Dismiss',
  // The sea, and its two states. "Agitated" rather than "rough" or "stormy":
  // it is the sea's own word in a forecast, and it is what the water is — the
  // same chop with a swell running under it, not weather that arrived.
  sea: 'Sea',
  seaCalm: 'Calm',
  seaAgitated: 'Agitated',
  // The world's hour. Day and the other two are the site's theme.
  hour: 'Time of day',
  hourDay: 'Day',
  hourSunset: 'Sunset',
  hourNight: 'Night',
  // High definition loads the world again, which the label has no room to say.
  detail: 'Detail',
  detailStandard: 'Standard',
  detailHigh: 'High definition',
  // The menu's other world setting. One word that has to cover a flying saucer
  // and a sailing boat, in three languages — "craft" does it in English and the
  // other two are Seb's to confirm.
  model: 'Craft',
  modelSaucer: 'Saucer',
  modelBoat: 'Boat',
  modelSurfer: 'Surfer',

  notFoundTitle: 'Nothing here',
  notFoundBody: 'That page does not exist, or it moved. The work is all one click away.',

  footerNote: 'Built as a static site. No backend, no database, no tracking.',
  emailLabel: 'Email',
} as const

export type Strings = { -readonly [K in keyof typeof en]: string }

const fr: Strings = {
  name: 'Sebastien Pinchetti',
  role: 'Développeur logiciel',
  bio: "Basé à Bruxelles, en Belgique, je conçois et développe des apps mobiles, de bureau et web, du premier croquis à l'app store.",
  homeTitle: "Développeur logiciel à Bruxelles",
  homeDescription: "Développeur logiciel à Bruxelles, en Belgique. Je conçois et développe des apps mobiles, de bureau et web, du premier croquis à l'app store.",
  exploreWorld: 'Monde 3D',

  skipToContent: 'Aller aux études de cas',
  navHome: 'Accueil',
  navWork: 'Projets',
  languages: 'Langue',
  menu: 'Menu',
  lightMode: 'Mode clair',


  homeWorkHeading: 'Projets choisis',
  workTitle: 'Projets',
  workPageTitle: 'Applications, outils et sites de Sebastien Pinchetti',
  worldPageTitle: 'Mes projets en 3D — Sebastien Pinchetti',
  workIntro: "Ce que j'ai construit. Pour chacun, les choix que j'ai faits et ce que ça a coûté ; quand le code n'est pas public, juste une description.",
  workDescription: "Des apps et des outils : recherche de photos privée, piano, schémas électriques, analyse de Scrabble, extension VS Code, chatbot RAG et d'autres.",
  worldDescription: "Surfez, naviguez ou volez d'île en île dans votre navigateur. Chacune est un projet : un iceberg, un piano géant, un escalier de tiroirs.",

  readCaseStudy: "Lire l'étude de cas",
  closeStudy: "Fermer l'étude de cas",
  backToWorld: 'Retour au monde',
  backToWork: 'Tous les projets',
  related: 'À lire aussi',
  labelYear: 'Année',
  labelStack: 'Stack',
  linkDemo: 'Lancer la démo',
  linkSite: 'Voir le site',
  linkRepo: 'Voir le code',
  linkPlay: 'Sur Google Play',
  linkAppStore: "Sur l'App Store",
  linkMarketplace: 'Sur le VS Code Marketplace',
  linkPrivacy: 'Confidentialité',
  linkSupport: 'Assistance',
  noLink: "Pas déployé — c'est le texte qui fait foi.",

  worldControls: 'ZQSD ou flèches pour voler · espace pour monter · maj pour accélérer',
  worldControlsTouch: 'Glissez pour voler · deux doigts pour monter',
  worldControlsBoat: 'ZQSD ou flèches pour naviguer · maj pour toute la voile',
  worldControlsBoatTouch: 'Glissez pour naviguer',
  worldControlsSurfer: 'ZQSD ou flèches pour surfer · espace pour sauter, encore en l’air pour une figure · maj pour foncer',
  worldControlsSurferTouch: 'Glissez pour surfer · touchez pour sauter, touchez ou balayez en l’air pour une figure',
  worldMap: 'Carte du monde',
  islandsSeen: 'Îles visitées',
  allSeen: 'Vous avez visité toutes les îles. Merci pour la visite.',
  savePhoto: 'Garder votre photo',
  slalom: 'Slalom',
  slalomMissed: 'Manquées',
  slalomBest: 'Record',
  slalomRecord: 'Nouveau record',
  barrel: 'Dans le tube',
  wipeout: 'Chute',
  sound: 'Son',
  soundNudge: 'Mieux avec le son',
  dismiss: 'Fermer',
  sea: 'Mer',
  seaCalm: 'Calme',
  seaAgitated: 'Agitée',
  hour: 'Heure',
  hourDay: 'Jour',
  hourSunset: 'Coucher du soleil',
  hourNight: 'Nuit',
  detail: 'Détail',
  detailStandard: 'Standard',
  detailHigh: 'Haute définition',
  model: 'Engin',
  modelSaucer: 'Soucoupe',
  modelBoat: 'Bateau',
  modelSurfer: 'Surfeur',

  notFoundTitle: 'Rien ici',
  notFoundBody: "Cette page n'existe pas, ou elle a bougé. Les projets sont à un clic.",

  footerNote: 'Site statique. Pas de backend, pas de base de données, pas de traceurs.',
  emailLabel: 'E-mail',
}

const nl: Strings = {
  name: 'Sebastien Pinchetti',
  role: 'Softwareontwikkelaar',
  bio: "Vanuit Brussel, België, ontwerp en bouw ik mobiele, desktop- en webapps, van de eerste schets tot in de appstore.",
  homeTitle: "Softwareontwikkelaar in Brussel",
  homeDescription: "Softwareontwikkelaar in Brussel, België. Ik ontwerp en bouw mobiele, desktop- en webapps, van de eerste schets tot in de appstore.",
  exploreWorld: '3D-wereld',

  skipToContent: 'Ga naar de casestudy’s',
  navHome: 'Home',
  navWork: 'Werk',
  languages: 'Taal',
  menu: 'Menu',
  lightMode: 'Lichte modus',


  homeWorkHeading: 'Geselecteerd werk',
  workTitle: 'Werk',
  workPageTitle: 'Apps, tools en websites van Sebastien Pinchetti',
  worldPageTitle: 'Mijn werk in 3D — Sebastien Pinchetti',
  workIntro: 'Wat ik gebouwd heb. Voor de meeste: wat ik koos, wat ik verwierp en wat het kostte; waar de code niet openbaar is, wat het doet.',
  workDescription: "Apps en developertools: privé foto's zoeken, piano leren, elektrische schema's, Scrabble-analyse, een VS Code-extensie, een RAG-chatbot en meer.",
  worldDescription: "Surf, vaar of vlieg van eiland naar eiland in je browser. Elk eiland is een project: een ijsberg, een reuzenpiano, een trap van archiefladen.",

  readCaseStudy: 'Lees de casestudy',
  closeStudy: 'Sluit de casestudy',
  backToWorld: 'Terug naar de wereld',
  backToWork: 'Al het werk',
  related: 'Lees ook',
  labelYear: 'Jaar',
  labelStack: 'Stack',
  linkDemo: 'Start de demo',
  linkSite: 'Bekijk de site',
  linkRepo: 'Bekijk de broncode',
  linkPlay: 'Op Google Play',
  linkAppStore: 'In de App Store',
  linkMarketplace: 'In de VS Code Marketplace',
  linkPrivacy: 'Privacybeleid',
  linkSupport: 'Ondersteuning',
  noLink: 'Niet uitgebracht — de tekst is het werkstuk.',

  worldControls: 'WASD of pijltjes om te vliegen · spatie om te stijgen · shift voor snelheid',
  worldControlsTouch: 'Sleep om te vliegen · twee vingers om te stijgen',
  worldControlsBoat: 'WASD of pijltjes om te varen · shift voor volle zeilen',
  worldControlsBoatTouch: 'Sleep om te varen',
  worldControlsSurfer: 'WASD of pijltjes om te surfen · spatie om te springen, nog eens in de lucht voor een trick · shift om te knallen',
  worldControlsSurferTouch: 'Sleep om te surfen · tik om te springen, tik of veeg in de lucht voor een trick',
  worldMap: 'Kaart van de wereld',
  islandsSeen: 'Bezochte eilanden',
  allSeen: 'Je hebt alle eilanden bezocht. Bedankt voor je bezoek.',
  savePhoto: 'Je foto bewaren',
  slalom: 'Slalom',
  slalomMissed: 'Gemist',
  slalomBest: 'Beste',
  slalomRecord: 'Nieuw record',
  barrel: 'In de barrel',
  wipeout: 'Gevallen',
  sound: 'Geluid',
  soundNudge: 'Beter met geluid',
  dismiss: 'Sluiten',
  sea: 'Zee',
  seaCalm: 'Kalm',
  seaAgitated: 'Bewogen',
  hour: 'Tijdstip',
  hourDay: 'Dag',
  hourSunset: 'Zonsondergang',
  hourNight: 'Nacht',
  detail: 'Detail',
  detailStandard: 'Standaard',
  detailHigh: 'Hoge definitie',
  model: 'Vaartuig',
  modelSaucer: 'Schotel',
  modelBoat: 'Boot',
  modelSurfer: 'Surfer',

  notFoundTitle: 'Hier is niets',
  notFoundBody: 'Die pagina bestaat niet, of is verhuisd. Het werk is één klik weg.',

  footerNote: 'Statische site. Geen backend, geen database, geen trackers.',
  emailLabel: 'E-mail',
}

export const STRINGS: Record<Locale, Strings> = { en, fr, nl }

export const CONTACT = {
  email: 'pinchetti.dev@gmail.com',
  github: 'https://github.com/Shambels',
} as const
