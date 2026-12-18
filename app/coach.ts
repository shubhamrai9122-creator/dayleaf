import {
  Profile,
  dayFor,
  totals,
  plan,
  slots,
  currentSlot,
  allowed,
  fmt,
  foods,
  searchText,
  offset,
  goals,
} from "./model"

// Local intent retrieval. Short utterances are encoded as word + subword features,
// weighted by inverse document frequency and compared with cosine similarity.
const corpus = {
  progress:
    "summary today progress track journal how am doing logged goals check day report update आज प्रगति हिसाब aaj din kaisa",
  water:
    "water hydrate hydration drink glasses drank thirsty fluids पानी प्यास paani pani kitna piya",
  energy:
    "calorie calories kcal energy consumed ate total remaining left कैलोरी calories kitni bachi",
  protein: "protein proteins high protein rich source muscle grams प्रोटीन protein kitna hua",
  sleep: "sleep bedtime routine bed rest tired wind down रात नींद sone neend",
  stress:
    "calm breath breathing relax anxious stress mindfulness meditate worried मन ध्यान तनाव सांस चिंता tanav saans",
  activity:
    "activity walk movement active exercise fitness steps workout minutes stretching चलना कसरत सैर व्यायाम chalna",
  recipes:
    "recipe make cook preparation instructions ingredients prepare how do make it विधि सामग्री कैसे बनाऊं बनाने banau banaun kaise",
  swap: "alternative swap replace change instead different another option something else dislike बदलें दूसरा विकल्प badlo aur kuch",
  quick: "quick fast easy fastest minutes time short जल्दी आसान jaldi",
  pantry: "pantry available home kitchen use ingredients fridge using have घर रसोई सामान ghar mein",
  meal: "food eat next lunch breakfast dinner snack meal meals plan menu suggest eating tonight tomorrow भूख भोजन खाना नाश्ता खाऊं खाऊँ दोपहर शाम अगला khana khau nashta kya",
  hello: "hello hi hey help namaste नमस्ते मदद",
}
function vectorize(text: string) {
  const v = new Map<string, number>()
  for (const word of text.toLowerCase().match(/[\p{L}\p{M}\d]+/gu) ?? []) {
    if (
      /^(i|a|an|is|in|how|to|the|it|me|my|with|aaj|what|do|can|about|for|of|you|should|please|है|का|की|में|मेरा|मुझे|क्या)$/.test(
        word,
      )
    )
      continue
    v.set(word, 2)
    for (let j = 0; j <= word.length - 3; j++) v.set("~" + word.slice(j, j + 3), 0.45)
  }
  return v
}
const docs = Object.entries(corpus).map(([intent, t]) => ({ intent, terms: vectorize(t) }))
const idf = (t: string) =>
  1 + Math.log((docs.length + 1) / (1 + docs.filter((d) => d.terms.has(t)).length))
function intentOf(s: string) {
  const v = vectorize(s)
  const norm = (m: Map<string, number>) =>
    Math.sqrt([...m].reduce((x, [t, w]) => x + (idf(t) * w) ** 2, 0)) || 1
  const n = norm(v)
  return docs
    .map(({ intent, terms }) => {
      const dot = [...v].reduce((x, [t, w]) => x + w * (terms.get(t) ?? 0) * idf(t) ** 2, 0)
      return { intent, similarity: dot / (norm(terms) * n) }
    })
    .sort((a, b) => b.similarity - a.similarity)[0]
}
const clinical =
  /\b(?:medic\w*|prescri\w*|dosage|dose|pain|hurt|pills?|anxiety disorder|diabet\w*|sugar level|pregnan\w*|symptom\w*|sick|bp|cancer|fever|diagnos\w*|allerg\w*|vomit\w*|treat\w*|fasting|starv\w*|disorder|kidney disease|children|baby|child|weight loss|lose weight|dawai|dava|suicid\w*|injur\w*)\b|दवाई|दवा|बीमारी|दर्द|बुखार|इलाज|आत्महत्या/i
const patterns = [
  /breakfast|morning|नाश्ता|nashta/i,
  /lunch|दोपहर/i,
  /snack|शाम/i,
  /dinner|tonight|रात/i,
]
export function answer(p: Profile, today: string, q: string) {
  const hi = p.hindi || /[\u0900-\u097F]/.test(q)
  const say = (a: string, b: string) => (hi ? b : a)
  if (clinical.test(q))
    return say(
      "I can help you track habits and choose meals. Please ask a qualified clinician about symptoms, treatments or medical diets. For an emergency, call local emergency services now.",
      "मैं भोजन और आदतें दर्ज करने में मदद कर सकती हूँ। लक्षण, उपचार या चिकित्सीय आहार के लिए डॉक्टर से बात करें। आपात स्थिति में तुरंत स्थानीय आपातकालीन सेवा से संपर्क करें।",
    )
  const d = dayFor(p, today),
    t = totals(d),
    g = p.targets
  const nextDay = /tomorrow|कल|kal\b/i.test(q)
  const menu = plan(p, nextDay ? offset(today, 1) : today)
  const prev = p.chat.at(-1)
  let slot = patterns.findIndex((re) => re.test(q))
  const prediction = intentOf(q)
  const namedMeal =
    /रात का खाना|दोपहर का खाना|खाना क्या|क्या खाऊ|नाश्ता क्या|dinner tonight|what[’']?s for (breakfast|lunch|dinner)/i.test(
      q,
    )
  const { intent, similarity } = namedMeal ? { intent: "meal", similarity: 1 } : prediction
  const follow = ["swap", "recipes"].includes(intent)
  if (slot < 0 && follow && prev) slot = patterns.findIndex((re) => re.test(prev.q))
  const remaining = menu.map((_, i) => i).filter((i) => !d.meals.some((m) => m.slot === i))
  if (slot < 0)
    slot = nextDay
      ? 0
      : (remaining.find((i) => i >= currentSlot()) ?? remaining[0] ?? currentSlot())
  const pool = allowed(p)
  const named = pool
    .map((f) => ({
      f,
      score:
        f.name
          .toLowerCase()
          .split(/[ &]+/)
          .filter((w) => w.length > 2 && q.toLowerCase().split(/[^a-z]+/).includes(w)).length +
        (q.includes(f.hindi) ? 3 : 0),
    }))
    .filter((r) => r.score)
    .sort((a, b) => b.score - a.score)[0]?.f
  const last = prev && pool.find((f) => prev.a.includes(f.name) || prev.a.includes(f.hindi))
  const chosen = named ?? (follow ? last : null) ?? menu[slot]
  const missing = say(
    "I couldn't find a match. Try changing your pantry or food preferences, or log a custom meal.",
    "कोई मेल नहीं मिला। खाने की पसंद बदलें या अपना भोजन खुद दर्ज करें।",
  )
  const describe = (f: typeof chosen | undefined) =>
    !f
      ? missing
      : say(
          f.name +
            " (" +
            f.portion +
            ") takes about " +
            f.mins +
            " min. Estimate per serving — " +
            f.kcal +
            " kcal and " +
            f.protein +
            " g protein.",
          f.hindi +
            " लगभग " +
            f.mins +
            " मिनट में बनता है। अनुमानित मात्रा प्रति सर्विंग " +
            f.kcal +
            " कैलोरी और " +
            f.protein +
            " ग्राम प्रोटीन।",
        )
  const summary = say(
    "You've logged " +
      d.meals.length +
      (d.meals.length === 1 ? " meal entry, " : " meal entries, ") +
      fmt(t.water) +
      " ml of water and " +
      t.activity +
      " active minutes today.",
    "आज आपने " +
      d.meals.length +
      " भोजन, " +
      fmt(t.water) +
      " मिली पानी और " +
      t.activity +
      " मिनट की गतिविधि दर्ज की है।",
  )
  const tip = say(
    p.goal === goals[2]
      ? "Try a short walk when you have a break."
      : p.goal === goals[3]
        ? "Take a moment for some gentle breathing."
        : "Next on your plan — " + describe(menu[slot]),
    p.goal === goals[2]
      ? "समय मिले तो थोड़ी देर टहलें।"
      : p.goal === goals[3]
        ? "एक मिनट आराम से सांस लें।"
        : "आपकी योजना में अगला भोजन — " + describe(menu[slot]),
  )
  if (/\b(mood|weight|weigh)\b|मूड|वज़न|वजन/i.test(q)) {
    const lastDate = Object.keys(p.days)
      .sort()
      .reverse()
      .find((date) => p.days[date].weight != null)
    return say(
      "Today’s mood — " +
        (d.mood || "no check-in yet") +
        ". " +
        (lastDate
          ? "Latest weight logged — " + p.days[lastDate].weight + " kg on " + lastDate + "."
          : "No weight recorded yet.") +
        " You can update both in Daily check-in.",
      "आज का मूड — " +
        (d.mood || "दर्ज नहीं है") +
        "। " +
        (lastDate
          ? "पिछला दर्ज वज़न " + p.days[lastDate].weight + " किलो (" + lastDate + ")।"
          : "वज़न दर्ज नहीं है।") +
        " Daily check-in में इसे बदलें।",
    )
  }
  const intro = say(
    "I can check your logs, suggest dishes and help you plan movement or rest. Try “What's for dinner?” or “How much water have I logged?”",
    "मैं आपका हिसाब देख सकती हूँ और भोजन, गतिविधि या आराम के सुझाव दे सकती हूँ। पूछें “रात का खाना क्या है?” या “आज कितना पानी पिया?”",
  )
  const words = q
    .toLowerCase()
    .split(/[\s?,.]+/)
    .filter(
      (x) =>
        x.length > 2 &&
        !/^(for|with|how|and|the|have|can|make|from|what|food|dinner|lunch|breakfast|use|cook|using|snack|meal|today|quick|protein|खाना|खाऊं|खाऊँ|क्या|रात|आज|दोपहर|नाश्ता)$/.test(
          x,
        ),
    )
  const matches = pool
    .map((f) => ({ f, n: words.filter((w) => searchText(f).split(/[^\p{L}\p{M}]+/u).includes(w)).length }))
    .filter((r) => r.n)
    .sort((a, b) => b.n - a.n)
  if (
    /\b(recipe|instructions|how (do i|to) (make|prepare|cook))\b|विधि|कैसे बना/i.test(q) ||
    (intent === "recipes" && similarity > 0.12)
  )
    return chosen
      ? describe(chosen) +
          "\n\n" +
          say("You’ll need ", "सामग्री • ") +
          chosen.ingredients +
          ".\n\n" +
          say(chosen.method, "बनाने की विधि अंग्रेज़ी में उपलब्ध है। " + chosen.method)
      : missing
  if (
    /\b(swap|instead|replace|another|alternative|different)\b|बदल|विकल्प/i.test(q) ||
    (intent === "swap" && similarity > 0.1)
  ) {
    const list = pool.filter((f) => f.slots.includes(slot) && f !== chosen && f !== menu[slot])
    return (
      say("Another option for " + slots[slot].toLowerCase() + " — ", "दूसरा विकल्प — ") +
      describe(list[0]) +
      say(" Use Swap in Meal plan to make the change.", " बदलने के लिए Meal plan में Swap चुनें।")
    )
  }
  if (/\bprotein\b|प्रोटीन/i.test(q)) {
    const high =
      pool
        .filter((f) => f.slots.includes(slot) && !d.meals.some((m) => m.food === f.id))
        .sort((a, b) => b.protein - a.protein)[0] ?? menu[slot]
    return (
      say(
        "You've logged about " +
          t.protein +
          " g against your " +
          g.protein +
          " g setting. One option for " +
          slots[slot].toLowerCase() +
          " is ",
        "आपके " +
          g.protein +
          " ग्राम के लक्ष्य में से लगभग " +
          t.protein +
          " ग्राम दर्ज हैं। एक विकल्प है ",
      ) + describe(named ?? high)
    )
  }
  if (/\b(water|paani|pani)\b|पानी/i.test(q) && !namedMeal)
    return say(
      "You’ve logged " +
        fmt(t.water) +
        " ml of water today against your " +
        fmt(g.water) +
        " ml setting. You can correct it by tapping the amount on the Water card.",
      "आज आपने " +
        fmt(t.water) +
        " मिली पानी दर्ज किया है। आपका लक्ष्य " +
        fmt(g.water) +
        " मिली है। Water पर + दबाकर पानी दर्ज करें।",
    )
  if (similarity < 0.07 && !named && !matches.length) return intro
  switch (intent) {
    case "water":
      return say(
        "You’ve logged " +
          fmt(t.water) +
          " ml today. Your tracker is set to " +
          fmt(g.water) +
          " ml. Tap + on Water to record a drink, or open Water to correct the total.",
        "आज आपने " +
          fmt(t.water) +
          " मिली पानी दर्ज किया है। आपका लक्ष्य " +
          fmt(g.water) +
          " मिली है। Water पर + दबाकर पानी दर्ज करें।",
      )
    case "energy":
      return named
        ? describe(named)
        : say(
            "Your " +
              d.meals.length +
              " food entries add up to about " +
              fmt(t.kcal) +
              " kcal. Your tracker is set to " +
              fmt(g.kcal) +
              " kcal. Portions and cooking oil can change the estimate.",
            "आज लगभग " +
              fmt(t.kcal) +
              " कैलोरी दर्ज हैं। आपकी सेटिंग " +
              fmt(g.kcal) +
              " कैलोरी है। मात्रा और तेल के अनुसार अनुमान बदलता है।",
          )
    case "sleep":
      return say(
        (d.sleep !== undefined ? "You recorded " + d.sleep + " hours of sleep. " : "") +
          "Try a consistent wind-down time. Put your phone aside, dim the lights and read a few pages before bed.",
        "सोने का समय नियमित रखें। फ़ोन अलग रखें, रोशनी धीमी करें और सोने से पहले थोड़ा पढ़ें।",
      )
    case "stress":
      return say(
        "Sit comfortably and let your shoulders drop. Breathe in gently, then let the breath out without forcing it. You can try Mindful minute on the Today tab.",
        "आराम से बैठें और कंधे ढीले छोड़ें। बिना ज़ोर लगाए धीरे से सांस लें और छोड़ें। Today पर Mindful minute आज़माएँ।",
      )
    case "activity":
      return say(
        "You’ve logged " +
          t.activity +
          " active minutes today. Your setting is " +
          g.activity +
          " min. If it feels comfortable, try a short walk at your own pace and log it in Activity.",
        "आज आपने " +
          t.activity +
          " मिनट की गतिविधि दर्ज की है। यदि आरामदायक लगे तो अपनी गति से थोड़ा टहलें और Activity में दर्ज करें।",
      )
    case "hello":
      return intro
    case "progress":
      return (
        summary +
        "\n\n" +
        (remaining.length ? tip : say("All four meal slots are logged.", "चारों भोजन दर्ज हैं।"))
      )
    case "quick":
      return describe(pool.filter((f) => f.slots.includes(slot)).sort((a, b) => a.mins - b.mins)[0])
  }
  if (!namedMeal && matches.length && (!named || intent === "pantry"))
    return matches
      .slice(0, 2)
      .map((r) => describe(r.f))
      .join("\n\n")
  if (/plan|menu|tomorrow|कल|योजना/i.test(q) && !patterns.some((re) => re.test(q)))
    return menu
      .map(
        (f, i) =>
          say(slots[i], ["नाश्ता", "दोपहर", "शाम", "रात"][i]) +
          " · " +
          (f ? say(f.name, f.hindi) : "—"),
      )
      .join("\n")
  return (
    say(
      (nextDay ? "Tomorrow’s " : "Your ") + slots[slot].toLowerCase() + " option — ",
      "आपके लिए एक विकल्प — ",
    ) + describe(chosen)
  )
}

// Inspect pixels only on the device. Compare a centre-weighted Lab-like colour
// histogram in concentric zones with the dish atlas via Hellinger distance.
function features(source: CanvasImageSource, x: number, y: number, size: number) {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 80
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!
  ctx.drawImage(source, x, y, size, size, 0, 0, 80, 80)
  const data = ctx.getImageData(0, 0, 80, 80).data
  const v = new Float32Array(2 * 8 * 8 * 6)
  let mass = 0
  for (let i = 0; i < 6400; i++) {
    const r = Math.hypot((i % 80) - 39.5, Math.floor(i / 80) - 39.5)
    if (r > 38) continue
    const [red, green, blue] = [data[4 * i], data[4 * i + 1], data[4 * i + 2]]
    const clip = (n: number, max: number) => Math.max(0, Math.min(max, Math.floor(n)))
    const l = clip((0.3 * red + 0.59 * green + 0.11 * blue) / 43, 5)
    const a = clip((red - green + 65) / 26, 7),
      b = clip((green - blue + 45) / 22, 7)
    const w = r < 25 ? 1 : 0.58
    v[(((r < 25 ? 0 : 1) * 8 + a) * 8 + b) * 6 + l] += w
    mass += w
  }
  return v.map((val) => Math.sqrt(val / mass))
}
let reference: Float32Array[] | undefined
export async function photoMatches(file: File, p: Profile) {
  if (file.size > 15000000) throw Error("Choose an image under 15 MB.")
  const img = await createImageBitmap(file)
  const s = Math.min(img.width, img.height)
  const sample = features(img, (img.width - s) / 2, (img.height - s) / 2, s)
  img.close()
  if (!reference) {
    const sheets = await Promise.all(
      ["/plates.jpg", "/extras.jpg"].map(async (src, i) => {
        const atlas = new Image()
        atlas.src = src
        await atlas.decode()
        const cols = i === 0 ? 4 : 2
        const w = atlas.naturalWidth / cols
        return Array.from({ length: cols ** 2 }, (_, index) =>
          features(atlas, (index % cols) * w, Math.floor(index / cols) * w, w),
        )
      }),
    )
    reference = sheets.flat()
  }
  return allowed(p)
    .filter((f) => f.id < foods.length)
    .map((f) => ({
      f,
      distance: reference![f.id].reduce((sum, v, i) => sum + (v - sample[i]) ** 2, 0),
    }))
    .sort((a, b) => a.distance - b.distance)
    .slice(0, 3)
    .map((r) => r.f)
}

/** A compact, plain-text journal summary for the Gemini coach. */
export function journalSummary(p: Profile, today: string) {
  const d = dayFor(p, today),
    t = totals(d),
    g = p.targets
  const menu = plan(p, today)
  const tomorrow = plan(p, offset(today, 1))
  const week = [1, 2, 3, 4, 5, 6].map((n) => {
    const day = dayFor(p, offset(today, -n))
    return `${offset(today, -n)}: ${fmt(totals(day).kcal)} kcal, ${fmt(totals(day).protein)} g protein, ${fmt(day.water)} ml water, ${fmt(day.activity)} min activity`
  })
  return [
    `Name: ${p.name || "not given"}. Focus: ${p.goal}. Food preference: ${p.diet}.`,
    `In the kitchen: ${p.pantry || "not given"}. Avoid: ${p.avoid || "nothing listed"}.`,
    `Today (${today}), time slot now: ${slots[currentSlot()]}.`,
    `Totals vs targets: ${fmt(t.kcal)}/${fmt(g.kcal)} kcal, ${fmt(t.protein)}/${fmt(g.protein)} g protein, ${fmt(t.water)}/${fmt(g.water)} ml water, ${fmt(t.activity)}/${fmt(g.activity)} min activity.`,
    `Logged today: ${d.meals.map((m) => `${slots[m.slot]} ${m.name} x${m.qty}`).join("; ") || "nothing yet"}.`,
    `Planned today: ${menu.map((f, i) => `${slots[i]} ${f ? `${f.name} (${f.kcal} kcal, ${f.protein} g protein, ${f.mins} min)` : "none"}`).join("; ")}.`,
    `Planned tomorrow: ${tomorrow.map((f, i) => `${slots[i]} ${f?.name ?? "none"}`).join("; ")}.`,
    `Habits done today: ${p.habits.filter((h) => d.done.includes(h.id)).map((h) => h.name).join(", ") || "none"} of ${p.habits.map((h) => h.name).join(", ")}.`,
    `Check-in: mood ${d.mood ?? "not logged"}, sleep ${d.sleep ?? "?"} h, weight ${d.weight ?? "?"} kg.`,
    `Past week:\n${week.join("\n")}`,
    `Other dishes allowed for this person: ${allowed(p).slice(0, 24).map((f) => f.name).join(", ")}.`,
    `Recent chat:\n${p.chat.slice(-4).map((c) => `Q: ${c.q}\nA: ${c.a.slice(0, 300)}`).join("\n") || "none"}`,
  ].join("\n")
}

/** True when the question is clinical, so it gets the fixed safety reply locally. */
export const isClinical = (q: string) => clinical.test(q)
