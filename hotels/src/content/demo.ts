/**
 * TEXTS OF THE INTERACTIVE DEMO (section "Try it" and the full-screen page /demo).
 * {hotel} is replaced with the hotel name (default "your hotel", or ?hotel=Name in the link).
 */

export type Place = "santorini" | "dubai" | "maldives";
export type Intent = "photo" | "video" | "music" | "stop" | "beach" | "look" | "dinner" | "weather" | "book" | "unknown";

export const PLACES: { id: Place; image: string }[] = [
  { id: "santorini", image: "/images/demo-view-santorini.jpg" },
  { id: "dubai", image: "/images/demo-view-dubai.jpg" },
  { id: "maldives", image: "/images/demo-view-maldives.jpg" },
];

const en = {
  placeNames: { santorini: "Santorini", dubai: "Dubai", maldives: "Maldives" } as Record<Place, string>,
  simulation: "Simulation",
  defaultHotel: "your hotel",
  hint: "Tap a command or type your own",
  inputPlaceholder: "Say something to the glasses…",
  send: "Ask",
  listening: "Listening…",
  thinking: "Thinking…",
  you: "You",
  comingSoon: "Coming soon",
  gallery: "Gallery",
  photoSaved: "Photo saved",
  photoTag: "Share it and tag @{hotel}",
  recording: "REC",
  videoSaved: "Video saved",
  nowPlaying: "Now playing",
  track: "Golden Hour — Lounge Mix",
  artist: "{hotel} playlist",
  musicStopped: "Music stopped",
  kioskTitle: "Try the glasses",
  kioskCta: "Bring this experience to your hotel",
  fullscreen: "Full screen",
  reset: "Reset",
  commands: [
    { intent: "photo", label: "Take a photo" },
    { intent: "video", label: "Record a video" },
    { intent: "music", label: "Play music" },
    { intent: "beach", label: "What's the best beach nearby?" },
    { intent: "look", label: "What am I looking at?" },
    { intent: "dinner", label: "Where should we eat tonight?" },
    { intent: "book", label: "Book a table for two at 9pm" },
  ] as { intent: Intent; label: string }[],
  answers: {
    santorini: {
      beach: { text: "For black sand and calm water, try Perissa or Perivolos — about 20 minutes by car. Want me to ask reception for a taxi?", card: "Perissa · Perivolos · ~20 min" },
      look: { text: "You're looking at the caldera. The island in the middle is Nea Kameni — a young volcano you can visit on a boat trip.", card: "Caldera · Nea Kameni" },
      dinner: { text: "For sunset, the terrace at {hotel} is hard to beat. In Oia, book early — the best tables go by 6pm.", card: "Sunset ~ 19:45" },
      weather: { text: "Sunny, 27°C with a light northerly breeze. Great for the boat trip this afternoon.", card: "☀︎ 27°C" },
    },
    dubai: {
      beach: { text: "Kite Beach is a local favourite — clean sand, a running track and great views of the Burj Al Arab. About 15 minutes by taxi.", card: "Kite Beach · ~15 min" },
      look: { text: "That's the Burj Khalifa — at 828 metres, the tallest building in the world. The observation decks are on levels 124, 125 and 148.", card: "Burj Khalifa · 828 m" },
      dinner: { text: "Tonight I'd start with the rooftop at {hotel}, then a walk along the marina. Shall I note it for the concierge?", card: "Marina walk · 20:00" },
      weather: { text: "Clear skies, 31°C. The sea breeze picks up after 5pm — perfect for the dhow cruise.", card: "☀︎ 31°C" },
    },
    maldives: {
      beach: { text: "The sandbank north of the island is only visible at low tide — today around 3pm. The boat leaves from the main jetty.", card: "Sandbank · low tide 15:00" },
      look: { text: "That's your resort's lagoon. The darker blue line marks the edge of the house reef — the best spot for turtles.", card: "House reef" },
      dinner: { text: "Tonight the beach at {hotel} has a seafood barbecue under the stars. Remember: sand between your toes, shoes optional.", card: "Beach BBQ · 19:30" },
      weather: { text: "Sunny with scattered clouds, 30°C, sea calm. A short tropical shower is possible later in the afternoon.", card: "⛅︎ 30°C" },
    },
  } as Record<Place, Record<"beach" | "look" | "dinner" | "weather", { text: string; card: string }>>,
  book: "Soon I'll be able to book this directly with {hotel}'s restaurant. This AI concierge feature is coming soon — for now, the front desk will be happy to help.",
  unknown: "This is a demo, so I know a few things for now. Try one of the commands below — like taking a photo or asking about the best beach.",
  keywords: {
    photo: ["photo", "picture", "pic", "snap", "φωτο", "φωτογραφ"],
    video: ["video", "record", "film", "βίντεο", "βιντεο", "εγγραφ"],
    stop: ["stop", "pause", "σταμάτα", "σταματα", "σβήσε"],
    music: ["music", "song", "play", "playlist", "μουσικ", "τραγούδ", "παίξε"],
    book: ["book", "reserve", "reservation", "table", "spa", "κλείσε", "κράτηση", "τραπέζι"],
    beach: ["beach", "swim", "sea", "παραλ", "θάλασσ", "μπάνιο"],
    dinner: ["eat", "dinner", "restaurant", "food", "lunch", "φαγητ", "εστιατ", "δείπνο", "φάμε"],
    weather: ["weather", "temperature", "rain", "sun", "καιρ", "θερμοκρασ", "βροχ"],
    look: ["look", "what is", "what's that", "see", "this", "τι βλέπω", "τι είναι", "κοιτάζω"],
  } as Record<Exclude<Intent, "unknown">, string[]>,
};

export type DemoDict = typeof en;

const el: DemoDict = {
  placeNames: { santorini: "Σαντορίνη", dubai: "Dubai", maldives: "Μαλδίβες" },
  simulation: "Προσομοίωση",
  defaultHotel: "το ξενοδοχείο σας",
  hint: "Πατήστε μια εντολή ή γράψτε τη δική σας",
  inputPlaceholder: "Πείτε κάτι στα γυαλιά…",
  send: "Ρώτα",
  listening: "Ακούω…",
  thinking: "Σκέφτομαι…",
  you: "Εσείς",
  comingSoon: "Έρχεται σύντομα",
  gallery: "Συλλογή",
  photoSaved: "Η φωτογραφία αποθηκεύτηκε",
  photoTag: "Μοιραστείτε τη με tag @{hotel}",
  recording: "REC",
  videoSaved: "Το βίντεο αποθηκεύτηκε",
  nowPlaying: "Παίζει τώρα",
  track: "Golden Hour — Lounge Mix",
  artist: "Playlist {hotel}",
  musicStopped: "Η μουσική σταμάτησε",
  kioskTitle: "Δοκιμάστε τα γυαλιά",
  kioskCta: "Φέρτε αυτή την εμπειρία στο ξενοδοχείο σας",
  fullscreen: "Πλήρης οθόνη",
  reset: "Επαναφορά",
  commands: [
    { intent: "photo", label: "Βγάλε φωτογραφία" },
    { intent: "video", label: "Τράβηξε βίντεο" },
    { intent: "music", label: "Βάλε μουσική" },
    { intent: "beach", label: "Ποια είναι η καλύτερη παραλία εδώ κοντά;" },
    { intent: "look", label: "Τι βλέπω;" },
    { intent: "dinner", label: "Πού να φάμε απόψε;" },
    { intent: "book", label: "Κλείσε τραπέζι για δύο στις 9" },
  ],
  answers: {
    santorini: {
      beach: { text: "Για μαύρη άμμο και ήρεμα νερά, Περίσσα ή Περίβολος — περίπου 20 λεπτά με αυτοκίνητο. Να ζητήσω ταξί από τη ρεσεψιόν;", card: "Περίσσα · Περίβολος · ~20′" },
      look: { text: "Βλέπετε την καλντέρα. Το νησί στη μέση είναι η Νέα Καμένη — ένα νέο ηφαίστειο που μπορείτε να επισκεφθείτε με σκάφος.", card: "Καλντέρα · Νέα Καμένη" },
      dinner: { text: "Για ηλιοβασίλεμα, η βεράντα στο {hotel} είναι δύσκολο να ξεπεραστεί. Στην Οία κλείστε νωρίς — τα καλύτερα τραπέζια φεύγουν μέχρι τις 6.", card: "Ηλιοβασίλεμα ~ 19:45" },
      weather: { text: "Ηλιόλουστος, 27°C με ελαφρύ βοριά. Ιδανικά για την εκδρομή με το σκάφος το απόγευμα.", card: "☀︎ 27°C" },
    },
    dubai: {
      beach: { text: "Η Kite Beach είναι αγαπημένη των ντόπιων — καθαρή άμμος, διάδρομος για τρέξιμο και θέα στο Burj Al Arab. Περίπου 15 λεπτά με ταξί.", card: "Kite Beach · ~15′" },
      look: { text: "Αυτό είναι το Burj Khalifa — με 828 μέτρα, το ψηλότερο κτίριο στον κόσμο. Τα παρατηρητήρια είναι στους ορόφους 124, 125 και 148.", card: "Burj Khalifa · 828 m" },
      dinner: { text: "Απόψε θα ξεκινούσα από το rooftop στο {hotel} και μετά βόλτα στη μαρίνα. Να το σημειώσω για τον concierge;", card: "Μαρίνα · 20:00" },
      weather: { text: "Καθαρός ουρανός, 31°C. Η θαλασσινή αύρα δυναμώνει μετά τις 5 — τέλεια για την κρουαζιέρα με dhow.", card: "☀︎ 31°C" },
    },
    maldives: {
      beach: { text: "Η αμμοσύρτη βόρεια του νησιού φαίνεται μόνο με την άμπωτη — σήμερα γύρω στις 3. Το σκάφος φεύγει από την κεντρική προβλήτα.", card: "Αμμοσύρτη · άμπωτη 15:00" },
      look: { text: "Αυτή είναι η λιμνοθάλασσα του resort σας. Η πιο σκούρα μπλε γραμμή δείχνει την άκρη του υφάλου — το καλύτερο σημείο για χελώνες.", card: "Ύφαλος" },
      dinner: { text: "Απόψε στην παραλία του {hotel} έχει μπάρμπεκιου με θαλασσινά κάτω από τα αστέρια. Τα παπούτσια είναι προαιρετικά.", card: "Beach BBQ · 19:30" },
      weather: { text: "Ηλιοφάνεια με λίγα σύννεφα, 30°C, ήρεμη θάλασσα. Πιθανή μια σύντομη τροπική μπόρα αργά το απόγευμα.", card: "⛅︎ 30°C" },
    },
  },
  book: "Σύντομα θα μπορώ να το κλείνω απευθείας με το εστιατόριο του {hotel}. Η λειτουργία AI concierge έρχεται σύντομα — προς το παρόν, η ρεσεψιόν θα σας εξυπηρετήσει με χαρά.",
  unknown: "Είμαι demo, οπότε ξέρω λίγα πράγματα προς το παρόν. Δοκιμάστε μία από τις παρακάτω εντολές — π.χ. μια φωτογραφία ή την καλύτερη παραλία.",
  keywords: en.keywords,
};

export const demoText = { en, el };
