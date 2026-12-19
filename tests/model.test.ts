import { describe, expect, it } from "vitest"
import { accountSchema, allowed, diets, foods, newProfile, offset, plan, slots, totals } from "../app/model"
import { answer, isClinical, journalSummary } from "../app/coach"

const today = "2026-12-18"

describe("meal plan", () => {
  it("fills every slot with a different dish", () => {
    const p = newProfile("Asha")
    const menu = plan(p, today)
    expect(menu).toHaveLength(slots.length)
    expect(menu.every(Boolean)).toBe(true)
    expect(new Set(menu.map((f) => f!.id)).size).toBe(slots.length)
  })

  it("respects the diet and ingredients to avoid", () => {
    const p = { ...newProfile(), diet: diets[0], avoid: "peanut" }
    for (const f of allowed(p)) expect(f.ingredients.toLowerCase()).not.toContain("peanut")
    for (const f of plan(p, today)) expect(allowed(p).map((a) => a.id)).toContain(f!.id)
  })

  it("keeps a swapped dish", () => {
    const p = newProfile()
    const lunchOptions = allowed(p).filter((f) => f.slots.includes(1))
    const pick = lunchOptions[lunchOptions.length - 1]!
    p.days[today] = { meals: [], water: 0, activity: 0, done: [], swaps: { 1: pick.id } }
    expect(plan(p, today)[1]?.id).toBe(pick.id)
  })
})

describe("journal", () => {
  it("adds up calories and protein by portion", () => {
    const f = foods[0]
    const t = totals({
      meals: [{ ...f, food: f.id, slot: 0, qty: 2 } as never],
      water: 500,
      activity: 20,
      done: [],
      swaps: {},
    })
    expect(t.kcal).toBe(Math.round(f.kcal * 2))
    expect(t.water).toBe(500)
  })

  it("accepts a new profile and rejects a broken account", () => {
    const p = newProfile("Ravi")
    expect(accountSchema.safeParse({ profiles: [p], selected: p.id }).success).toBe(true)
    expect(accountSchema.safeParse({ profiles: [], selected: p.id }).success).toBe(false)
  })

  it("moves dates by whole days", () => {
    expect(offset(today, 1)).toBe("2026-12-19")
    expect(offset(today, -18)).toBe("2026-11-30")
  })
})

describe("coach", () => {
  it("routes medical questions to the safety reply", () => {
    expect(isClinical("What dose of pills should I take for fever?")).toBe(true)
    expect(isClinical("मुझे बुखार है")).toBe(true)
    expect(isClinical("What's for dinner?")).toBe(false)
  })

  it("answers locally in English and Hindi", () => {
    const p = newProfile("Asha")
    expect(answer(p, today, "How am I doing today?").length).toBeGreaterThan(10)
    const hi = answer({ ...p, hindi: true }, today, "आज कितना पानी पिया?")
    expect(/[\u0900-\u097F]/.test(hi)).toBe(true)
  })

  it("summarises the journal for Gemini without the chat log growing unbounded", () => {
    const p = newProfile("Asha")
    const s = journalSummary(p, today)
    expect(s).toMatch(/2,?000/)
    expect(s.length).toBeLessThan(6000)
  })
})
