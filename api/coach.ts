// Vercel Function: answers Mira's questions with Gemini.
//
// The Gemini key lives only on the server, as the GEMINI_API_KEY environment
// variable in the Vercel project. The browser sends the question plus a compact
// summary of the visitor's journal; nothing is stored here.

// Tried in order; a busy or rate-limited model hands over to the next one.
const MODELS = [
  ...new Set([process.env.GEMINI_MODEL || "gemini-3.5-flash-lite", "gemini-3.8-flash"]),
]
const endpoint = (model: string) =>
  `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`
const RETRYABLE = new Set([429, 500, 503])

const MAX_QUESTION = 500
const MAX_CONTEXT = 6000
const WINDOW_MS = 60_000
const PER_WINDOW = 8

// Best-effort limit per address. Function instances are short-lived, so this
// only slows bursts; set a quota on the key in Google AI Studio as the real cap.
const hits = new Map<string, number[]>()
function limited(ip: string) {
  const now = Date.now()
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS)
  recent.push(now)
  hits.set(ip, recent)
  if (hits.size > 5000) hits.clear()
  return recent.length > PER_WINDOW
}

const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } })

const SYSTEM = `You are Mira, the friendly wellness coach inside Dayleaf, a journal for adults who cook Indian meals at home.
- Answer in 2 to 5 short sentences, or a short list when listing options. Plain text only, no markdown headings or tables.
- Use the journal summary you are given: today's totals against targets, the planned menu, habits and recent chat. Mention real numbers when they help.
- Suggest dishes that fit the person's food preference and avoid their listed ingredients. Prefer dishes from the planned menu or catalogue in the summary.
- Reply in Hindi (Devanagari) when the person writes in Hindi or prefers Hindi; otherwise reply in English.
- Give general wellness guidance only. Do not diagnose, prescribe, or give medical diets or supplement doses. For symptoms or medical questions, suggest a qualified clinician; for emergencies, local emergency services.
- Nutrition figures in the journal are estimates; say so if precision matters.`

export async function POST(request: Request) {
  const key = process.env.GEMINI_API_KEY
  if (!key) return json({ error: "Gemini is not configured." }, 503)

  // Only the Dayleaf page itself may call this function.
  const origin = request.headers.get("origin")
  let sameOrigin = !origin
  try {
    sameOrigin ||= new URL(origin!).host === request.headers.get("host")
  } catch {}
  if (!sameOrigin) return json({ error: "Invalid request." }, 403)

  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "unknown"
  if (limited(ip)) return json({ error: "Too many questions. Try again in a minute." }, 429)

  let body: { question?: unknown; context?: unknown; hindi?: unknown }
  try {
    body = await request.json()
  } catch {
    return json({ error: "Invalid request." }, 400)
  }
  const question = typeof body.question === "string" ? body.question.trim().slice(0, MAX_QUESTION) : ""
  const context = typeof body.context === "string" ? body.context.slice(0, MAX_CONTEXT) : ""
  if (!question) return json({ error: "Ask a question." }, 400)

  const prompt = `Journal summary:\n${context}\n\nPreferred language: ${body.hindi ? "Hindi" : "English"}\n\nQuestion: ${question}`

  const payload = JSON.stringify({
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: [{ role: "user", parts: [{ text: prompt }] }],
    // Short coaching replies need little reasoning; low thinking keeps them quick.
    generationConfig: { temperature: 0.6, maxOutputTokens: 1024, thinkingConfig: { thinkingLevel: "low" } },
  })
  const deadline = Date.now() + 15_000
  // Alternate models so a busy or slow one hands over quickly.
  const attempts = [...MODELS, ...MODELS]
  for (const [i, model] of attempts.entries()) {
    const left = deadline - Date.now()
    if (left < 1500) break
    let response: Response
    try {
      response = await fetch(endpoint(model), {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: payload,
        signal: AbortSignal.timeout(Math.min(7_000, left)),
      })
    } catch (e) {
      console.error("Gemini request failed", model, e instanceof Error ? e.name : e)
      continue
    }
    if (!response.ok) {
      console.error("Gemini error", model, response.status, (await response.text()).slice(0, 300))
      if (!RETRYABLE.has(response.status)) continue
      if (i % MODELS.length === MODELS.length - 1) await new Promise((r) => setTimeout(r, 600))
      continue
    }
    const data = (await response.json()) as {
      candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] } }[]
    }
    const answer = (data.candidates?.[0]?.content?.parts ?? [])
      .filter((p) => !p.thought && p.text)
      .map((p) => p.text)
      .join("")
      .trim()
      .slice(0, 2400)
    if (answer) return json({ answer, model })
    console.error("Gemini empty answer", model)
  }
  return json({ error: "Gemini could not answer right now." }, 502)
}
