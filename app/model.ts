import { z } from "zod"

export const slots = ["Breakfast", "Lunch", "Snack", "Dinner"]
export const goals = [
  "Eat balanced meals",
  "Get more protein",
  "Stay active",
  "Manage stress",
] as const
export const diets = ["Vegetarian", "Plant-based", "Include eggs", "All foods"] as const
export const metricKeys = ["kcal", "protein", "water", "activity"] as const
export type Metric = (typeof metricKeys)[number]
export const titles = { kcal: "Calories", protein: "Protein", water: "Water", activity: "Activity" }
export const units = { kcal: "kcal", protein: "g", water: "ml", activity: "min" }
const amount = z.number().finite().nonnegative().max(100000)
const label = z.string().min(1).max(80)
const id = z.string().min(1).max(50)
const dayKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const mealSchema = z.object({
  id,
  slot: z.number().int().min(0).max(3),
  name: label,
  food: z.number().int(),
  kcal: amount,
  protein: amount,
  qty: amount,
})
const dailySchema = z.object({
  meals: z.array(mealSchema),
  water: amount,
  activity: amount,
  weight: amount.optional(),
  sleep: amount.optional(),
  mood: z.string().optional(),
  done: z.array(id),
  swaps: z.record(z.string().regex(/^[0-3]$/), z.number().int()),
})
const profileSchema = z.object({
  id,
  name: z.string().max(24),
  goal: z.enum(goals),
  diet: z.enum(diets),
  pantry: z.string().max(160),
  avoid: z.string().max(160),
  targets: z.object({ kcal: amount, protein: amount, water: amount, activity: amount }),
  days: z.record(dayKey, dailySchema),
  habits: z.array(z.object({ id, name: label })).max(20),
  likes: z.array(z.number()),
  hindi: z.boolean(),
  chat: z
    .array(
      z.object({
        q: z.string().max(500),
        a: z.string().max(2400),
        date: dayKey,
        via: z.enum(["gemini", "local"]).optional(),
      }),
    )
    .max(50),
})
export const accountSchema = z.object({
  profiles: z.array(profileSchema).min(1).max(8),
  selected: id,
})
export type Profile = z.infer<typeof profileSchema>
export type Account = z.infer<typeof accountSchema>
export type Day = z.infer<typeof dailySchema>
export type Meal = z.infer<typeof mealSchema>
export const uid = () => crypto.randomUUID()
export function newProfile(name = ""): Profile {
  return {
    id: uid(),
    name,
    goal: goals[0],
    diet: diets[0],
    pantry: "",
    avoid: "",
    targets: { kcal: 2000, protein: 60, water: 2000, activity: 30 },
    habits: [
      { id: "stretch", name: "Morning stretch" },
      { id: "walk", name: "Take a walk" },
      { id: "calm", name: "Mindful minute" },
      { id: "bed", name: "Wind down for bed" },
    ],
    days: {},
    likes: [],
    hindi: false,
    chat: [],
  }
}
export function dayFor(p: Profile, date: string): Day {
  return p.days[date] ?? { meals: [], water: 0, activity: 0, done: [], swaps: {} }
}
export function totals(d: Day) {
  const sum = (k: "kcal" | "protein") => d.meals.reduce((acc, f) => acc + f[k] * f.qty, 0)
  return {
    kcal: Math.round(sum("kcal")),
    protein: Math.round(sum("protein") * 10) / 10,
    water: d.water,
    activity: d.activity,
  }
}
export function stamp(d = new Date()) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-")
}
export function dateAt(key: string, n = 0) {
  const date = new Date(key + "T12:00:00")
  date.setDate(date.getDate() + n)
  return date
}
export const offset = (key: string, n: number) => stamp(dateAt(key, n))
export const displayDate = (
  key: string,
  opts: Intl.DateTimeFormatOptions = { weekday: "long", day: "numeric", month: "long" },
) => dateAt(key).toLocaleDateString("en-IN", opts)
export const currentSlot = () => {
  const h = new Date().getHours()
  return h < 11 ? 0 : h < 15 ? 1 : h < 18 ? 2 : 3
}
export const fmt = (v: number) => v.toLocaleString("en-IN", { maximumFractionDigits: 2 })

export type Food = {
  id: number
  name: string
  hindi: string
  slots: number[]
  portion: string
  kcal: number
  protein: number
  mins: number
  ingredients: string
  method: string
  kind: number
}
type Row = [string, string, number[], string, number, number, number, string, string, number?]
// Approximate portions for planning. These are editable catalogue examples, never a medical prescription.
// First 16 IDs map to the illustrated menu atlas, in reading order.
const menu: Row[] = [
  [
    "Kanda poha",
    "कांदा पोहा",
    [0, 2],
    "1 bowl",
    280,
    7,
    15,
    "Flattened rice (poha), onion, peanuts, curry leaves, lemon, turmeric",
    "Rinse the poha and let it soften. Sauté the onion, peanuts and curry leaves with turmeric. Fold in the poha, steam until hot and finish with lemon.",
  ],
  [
    "Idli & sambar",
    "इडली सांभर",
    [0, 3],
    "3 idlis + 1 cup sambar",
    310,
    12,
    25,
    "Fermented rice and urad dal batter, toor dal, mixed vegetables, tamarind, sambar powder",
    "Steam the idlis until set. Simmer cooked dal, vegetables and tamarind with sambar powder until tender. Ladle over the idlis.",
  ],
  [
    "Masala dosa",
    "मसाला डोसा",
    [0, 3],
    "1 dosa + chutney",
    360,
    9,
    20,
    "Rice and urad dal batter, potato, onion, curry leaves, coconut chutney",
    "Mash boiled potatoes with sautéed onion and curry leaves. Spread the batter on a hot tawa. Cook until crisp, fill and fold.",
  ],
  [
    "Banana almond oats",
    "केला बादाम ओट्स",
    [0],
    "1 bowl",
    345,
    10,
    10,
    "Oats, banana, almonds, cinnamon, water",
    "Simmer rolled oats in water until creamy. Slice a banana on top, then sprinkle with almonds and cinnamon.",
  ],
  [
    "Rajma chawal",
    "राजमा चावल",
    [1, 3],
    "1 cup rajma + 1 cup rice",
    475,
    19,
    25,
    "Fully cooked kidney beans, rice, tomato, onion, ginger, cumin",
    "Soften onions and ginger with cumin. Stir in tomatoes, then add fully cooked beans. Simmer until thick and serve with steamed rice.",
  ],
  [
    "Dal tadka & roti",
    "दाल तड़का और रोटी",
    [1, 3],
    "1 bowl dal + 2 rotis",
    440,
    18,
    30,
    "Toor dal, whole wheat roti, tomato, garlic, cumin, turmeric",
    "Cook the dal with turmeric until soft. Sizzle cumin and garlic with tomatoes, mix into the dal and serve with warm rotis.",
  ],
  [
    "Paneer masala & roti",
    "पनीर मसाला और रोटी",
    [1, 3],
    "1 bowl + 2 rotis",
    520,
    24,
    25,
    "Paneer (milk), whole wheat roti, onion, tomato, ginger, garam masala",
    "Sauté onion and ginger. Add crushed tomatoes and spices and cook until thick. Warm paneer cubes in the sauce and serve with roti.",
    1,
  ],
  [
    "Vegetable pulao",
    "वेज पुलाव",
    [1, 3],
    "1½ cups",
    360,
    9,
    25,
    "Basmati rice, carrots, peas, beans, cumin, bay leaf",
    "Rinse the rice. Sauté the cumin, bay leaf and chopped vegetables, add rice and water, then cover and cook until tender.",
  ],
  [
    "Fresh fruit bowl",
    "ताज़े फल",
    [2, 0],
    "1 bowl",
    145,
    2,
    5,
    "Papaya, banana, pomegranate, lime",
    "Wash and peel the fruit. Cut into chunks and toss with pomegranate seeds and fresh lime.",
  ],
  [
    "Chana chaat",
    "चना चाट",
    [2, 0, 1],
    "1 bowl",
    210,
    11,
    10,
    "Cooked chickpeas, cucumber, tomato, coriander, lime, cumin",
    "Dice the cucumber and tomato, mix with the cooked chickpeas and season with lime, coriander and roasted cumin.",
  ],
  [
    "Berry curd bowl",
    "दही और बेरी",
    [2, 0],
    "1 bowl",
    180,
    10,
    5,
    "Plain curd (milk), berries, banana",
    "Spoon plain curd into a bowl. Top with washed berries and sliced banana.",
    1,
  ],
  [
    "Roasted makhana",
    "भुना मखाना",
    [2],
    "2 cups",
    120,
    4,
    8,
    "Makhana (fox nuts), cumin, black pepper",
    "Dry roast the makhana over low heat until crisp. Sprinkle with roasted cumin and pepper.",
  ],
  [
    "Moong dal khichdi",
    "मूंग दाल खिचड़ी",
    [3, 1],
    "1½ cups",
    380,
    15,
    30,
    "Moong dal, rice, carrot, peas, ginger, turmeric, cumin",
    "Rinse rice and split moong dal. Cook with diced vegetables, ginger, spices and plenty of water until soft.",
  ],
  [
    "Palak paneer & roti",
    "पालक पनीर और रोटी",
    [3, 1],
    "1 bowl + 2 rotis",
    485,
    23,
    25,
    "Spinach, paneer (milk), whole wheat roti, garlic, tomato, cumin",
    "Blanch and blend the spinach. Cook garlic, tomato and cumin, stir in spinach, then warm the paneer in the sauce. Serve with rotis.",
    1,
  ],
  [
    "Besan chilla",
    "बेसन चीला",
    [0, 3, 2],
    "2 chillas + chutney",
    295,
    14,
    15,
    "Besan (chickpea flour), onion, tomato, coriander, mint chutney",
    "Whisk the besan with water into a smooth batter. Mix in finely chopped vegetables. Spread thinly and cook both sides until set and golden.",
  ],
  [
    "Chole & rice",
    "छोले चावल",
    [1, 3],
    "1 cup chole + 1 cup rice",
    490,
    18,
    25,
    "Cooked chickpeas, rice, tomato, ginger, onion, chana masala",
    "Cook onion, tomato and ginger into a thick base. Add masala, chickpeas and a little water. Simmer and serve with rice.",
  ],
  [
    "Egg bhurji & toast",
    "अंडा भुर्जी",
    [0, 3],
    "2 eggs + 2 slices",
    365,
    20,
    15,
    "Eggs, whole wheat bread, tomato, onion, turmeric",
    "Soften chopped onion and tomato. Stir in beaten eggs and cook until fully set. Serve with toast.",
    2,
  ],
  [
    "Chicken rice bowl",
    "चिकन चावल",
    [1, 3],
    "1 bowl",
    470,
    34,
    20,
    "Fully cooked chicken, rice, carrots, peas, ginger, cumin",
    "Sauté carrots and peas with ginger and cumin. Stir in steamed rice and fully cooked chicken. Heat thoroughly and serve hot.",
    3,
  ],
  [
    "Tofu bhurji",
    "टोफू भुर्जी",
    [0, 1, 3],
    "1 bowl + 2 rotis",
    390,
    22,
    15,
    "Tofu (soy), onion, tomato, whole wheat roti, turmeric",
    "Crumble firm tofu into a pan with softened onion, turmeric and tomato. Sauté until hot and serve with warm roti.",
  ],
  [
    "Peanut sundal",
    "मूंगफली सुंदल",
    [2],
    "½ cup",
    220,
    10,
    10,
    "Boiled peanuts, coconut, curry leaves, mustard seeds",
    "Temper mustard seeds with curry leaves. Toss in the boiled peanuts and finish with grated coconut.",
  ],
]
export const foods: Food[] = menu.map(
  ([name, hindi, slots, portion, kcal, protein, mins, ingredients, method, kind = 0], id) => ({
    id,
    name,
    hindi,
    slots,
    portion,
    kcal,
    protein,
    mins,
    ingredients,
    method,
    kind,
  }),
)
export const pieces = (s: string) =>
  s
    .toLowerCase()
    .split(/[,;\n]/)
    .map((x) => x.trim())
    .filter(Boolean)
export const searchText = (f: Food) => [f.name, f.hindi, f.ingredients].join(" ").toLowerCase()
export function allowed(p: Profile) {
  const level = [1, 0, 2, 3][diets.indexOf(p.diet)]
  return foods.filter(
    (f) => f.kind <= level && !pieces(p.avoid).some((word) => searchText(f).includes(word)),
  )
}
// Rotate by day, promote pantry matches and favourites, then penalise recent repeats.
export function plan(p: Profile, date: string) {
  const day = Math.floor(Date.parse(date) / 86400000)
  const choices = allowed(p),
    pantry = pieces(p.pantry)
  const used = new Set<number>()
  const past = [1, 2, 3].flatMap((n) => dayFor(p, offset(date, -n)).meals.map((m) => m.food))
  return slots.map((_, slot) => {
    const list = choices.filter((f) => f.slots.includes(slot))
    const pinned = list.find((f) => f.id === dayFor(p, date).swaps[slot])
    const score = (f: Food, i: number) => {
      const affinity =
        pantry.filter((word) => searchText(f).includes(word)).length * 2.4 +
        (p.likes.includes(f.id) ? 1 : 0)
      return (
        affinity +
        (p.goal === goals[1] ? f.protein * 0.18 : 0) +
        (p.goal === goals[3] && f.mins <= 15 ? 0.8 : 0) -
        (past.includes(f.id) ? 1.8 : 0) -
        (used.has(f.id) ? 30 : 0) +
        (((i + day + slot * 3) % list.length) / list.length) * 3
      )
    }
    const best =
      pinned || list.map((f, i) => ({ f, rank: score(f, i) })).sort((a, b) => b.rank - a.rank)[0]?.f
    if (best) used.add(best.id)
    return best as Food | undefined
  })
}
