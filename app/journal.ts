import { type Account, type Day, type Profile, newProfile, offset, plan, stamp, uid } from "./model"

/**
 * Where the journal lives. The hosted app saves to the private server route; the
 * public demo build (VITE_DEMO=1) keeps everything in this browser's localStorage.
 */
export const isDemo = import.meta.env.VITE_DEMO === "1"

export type Loaded = { revision: number; account: Account | null; firstName: string }

const KEY = "dayleaf:demo-journal"

export async function loadJournal(signal: AbortSignal): Promise<Loaded> {
  if (isDemo) {
    let stored: { revision: number; account: Account } | null = null
    try {
      stored = JSON.parse(localStorage.getItem(KEY) || "null")
    } catch {}
    if (stored) return { ...stored, firstName: "" }
    return { revision: 0, account: sampleAccount(), firstName: "" }
  }
  const r = await fetch("/api/journal", { cache: "no-store", signal })
  if (!r.ok) throw new Error("Could not open your private journal. Please sign in and retry.")
  return (await r.json()) as Loaded
}

export async function saveJournal(account: Account, revision: number): Promise<number> {
  if (isDemo) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ revision: revision + 1, account }))
    } catch {
      throw new Error("This browser's storage is full or blocked. Export your profile to keep it.")
    }
    return revision + 1
  }
  const response = await fetch("/api/journal", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ account, revision }),
  })
  const ret = (await response.json()) as { revision: number; error?: string }
  if (!response.ok) throw Error(ret.error || "Could not save. Retry when connected.")
  return ret.revision
}

/** Clears this browser's demo journal and starts again from the sample week. */
export function resetDemo() {
  try {
    localStorage.removeItem(KEY)
  } catch {}
  location.reload()
}

/** A synthetic week so the demo's charts and 3D scenes have something to show. */
function sampleAccount(): Account {
  const p: Profile = newProfile("Asha")
  const today = stamp()
  const moods = ["Good", "Okay", "Great", "Tired", "Good", "Great"]
  for (let back = 6; back >= 1; back--) {
    const key = offset(today, -back)
    const menu = plan(p, key)
    const slots = back % 3 === 0 ? [0, 1, 3] : [0, 1, 2, 3]
    const day: Day = {
      meals: slots.flatMap((s) => {
        const f = menu[s]
        if (!f) return []
        return [
          {
            id: uid(),
            slot: s,
            name: f.name,
            food: f.id,
            kcal: f.kcal,
            protein: f.protein,
            qty: s === 1 && back % 2 ? 1.5 : 1,
          },
        ]
      }),
      water: 1250 + ((back * 370) % 900),
      activity: [20, 35, 15, 45, 30, 25][back - 1],
      sleep: [7.5, 6.5, 8, 7, 6, 7.5][back - 1],
      weight: Math.round((64.2 + back * 0.15) * 10) / 10,
      mood: moods[back - 1],
      done: p.habits.slice(0, 1 + (back % 4)).map((h) => h.id),
      swaps: {},
    }
    p.days[key] = day
  }
  return { profiles: [p], selected: p.id }
}
