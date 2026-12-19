"use client"
import { useState, useRef, useEffect } from "react"
import {
  Mic,
  Check,
  Trash2,
  Volume2,
  Send,
  Sparkles,
  UserRound,
  Download,
  UserPlus,
  SlidersHorizontal,
} from "lucide-react"
import {
  type Profile,
  type Account,
  type Day,
  type Metric,
  newProfile,
  metricKeys,
  titles,
  units,
  stamp,
  offset,
  displayDate,
  diets,
  goals,
  dayFor,
  totals,
  fmt,
} from "./model"
import { answer, journalSummary, isClinical } from "./coach"
import { isDemo, webAccounts } from "./journal"
import { WeekBars, Scene, use3D, type BarLayout } from "./three"

// Minimal shape of the browser's speech recognition API, which TypeScript's DOM types omit.
type Recognition = {
  lang: string
  start(): void
  stop(): void
  abort(): void
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
  onend: (() => void) | null
  onerror: (() => void) | null
}
type RecognitionWindow = Window & {
  SpeechRecognition?: new () => Recognition
  webkitSpeechRecognition?: new () => Recognition
}

export function Coach({
  p,
  save,
  today,
}: {
  p: Profile
  save: (v: Partial<Profile>) => void
  today: string
}) {
  const [query, setQuery] = useState(""),
    [listening, setListening] = useState(false)
  const [confirm, setConfirm] = useState(false),
    [warning, setWarning] = useState("")
  const [thinking, setThinking] = useState("")
  // Remember the Gemini choice on this device, so it survives switching tabs.
  const [useGemini, setUseGeminiState] = useState(() => {
    try {
      return localStorage.getItem("dayleaf-gemini") === "1"
    } catch {
      return false
    }
  })
  const setUseGemini = (on: boolean) => {
    setUseGeminiState(on)
    try {
      localStorage.setItem("dayleaf-gemini", on ? "1" : "0")
    } catch {}
  }
  const activeRequest = useRef<AbortController | null>(null)
  const messages = useRef<HTMLDivElement>(null)
  const mic = useRef<Recognition | null>(null)
  const hi = p.hindi
  useEffect(() => {
    const el = messages.current!
    el.scrollTop = el.scrollHeight
  }, [p.chat, thinking])
  useEffect(
    () => () => {
      activeRequest.current?.abort()
      mic.current?.abort()
      window.speechSynthesis?.cancel()
    },
    [],
  )
  const ask = async (s: string) => {
    const q = s.trim().slice(0, 500)
    if (!q || thinking) return
    setQuery("")
    setWarning("")
    setConfirm(false)
    let a = ""
    // The user can opt into sending a summary to Gemini. Clinical questions and
    // any failure, falls back to Mira's local guided replies.
    if (webAccounts && useGemini && !isClinical(q)) {
      const abort = new AbortController()
      activeRequest.current = abort
      setThinking(q)
      try {
        const r = await fetch("/api/coach", {
          signal: abort.signal,
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            question: q,
            context: journalSummary(p, today),
            hindi: hi,
            guest: isDemo(),
          }),
        })
        const res = (await r.json().catch(() => ({}))) as { answer?: string; error?: string }
        if (r.ok && res.answer) a = res.answer
        else if (r.status === 429)
          setWarning(res.error || "Too many questions. Using quick replies for now.")
      } catch {}
      if (abort.signal.aborted) return
      activeRequest.current = null
      if (!a) setWarning((old) => old || "Gemini is unavailable. Mira used a local reply.")
      setThinking("")
    }
    save({
      chat: [
        ...p.chat.slice(-49),
        { q, a: a || answer(p, today, q), date: today, via: a ? "gemini" : "local" },
      ],
    })
  }
  function dictate() {
    if (listening) {
      mic.current?.stop()
      return
    }
    const w = window as RecognitionWindow,
      Voice = w.SpeechRecognition || w.webkitSpeechRecognition
    if (!Voice) {
      setWarning("Dictation is unavailable here. Try typing or use your keyboard microphone.")
      return
    }
    const rec = new Voice()
    mic.current = rec
    rec.lang = hi ? "hi-IN" : "en-IN"
    rec.onresult = (ev) => setQuery(ev.results[0][0].transcript.slice(0, 500))
    rec.onend = () => setListening(false)
    rec.onerror = () => setWarning("Couldn’t hear you. Check microphone access or type below.")
    setListening(true)
    setWarning("")
    try {
      rec.start()
    } catch {
      setListening(false)
      setWarning("Couldn’t start dictation.")
    }
  }
  function speak(t: string) {
    if (!window.speechSynthesis) {
      setWarning("Voice playback isn’t available here.")
      return
    }
    window.speechSynthesis.cancel()
    const speech = new SpeechSynthesisUtterance(t)
    speech.lang = /[\u0900-\u097F]/.test(t) ? "hi-IN" : "en-IN"
    speech.onerror = () => setWarning("Voice playback isn’t available for this language.")
    window.speechSynthesis.speak(speech)
  }
  const starters = hi
    ? ["मेरा आज का हिसाब", "रात का खाना क्या है?", "प्रोटीन कितना है?", "तनाव कैसे कम करूं?"]
    : ["How am I doing today?", "What’s for dinner?", "High protein options", "Help me relax"]
  return (
    <section className="card coach">
      <div className="line between coachHeader">
        <div className="line">
          <span className="tint purple">
            <Sparkles />
          </span>
          <div>
            <h1 className="srOnly">Coach</h1>
            <h2>Mira</h2>
            <small>Personal wellness coach</small>
          </div>
        </div>
        <div className="line">
          <div className="segments">
            <button
              disabled={!!thinking}
              onClick={() => save({ hindi: false })}
              className={!hi ? "selected" : ""}
            >
              EN
            </button>
            <button
              disabled={!!thinking}
              onClick={() => save({ hindi: true })}
              className={hi ? "selected" : ""}
            >
              हिंदी
            </button>
          </div>
          {!!p.chat.length && (
            <button
              className="icon quiet"
              disabled={!!thinking}
              aria-label="Clear chat"
              onClick={() => setConfirm(!confirm)}
            >
              <Trash2 />
            </button>
          )}
        </div>
      </div>
      {confirm && (
        <div className="line summary between">
          Clear all messages?
          <button
            className="danger text"
            onClick={() => {
              save({ chat: [] })
              setConfirm(false)
            }}
          >
            Clear
          </button>
        </div>
      )}
      <div ref={messages} className="messages">
        <div className="bubble">
          {hi
            ? "नमस्ते" +
              (p.name ? " " + p.name : "") +
              "! मैं मीरा हूँ। आज के भोजन, पानी, गतिविधि या आराम के बारे में पूछें।"
            : "Hi" +
              (p.name ? " " + p.name : "") +
              "! I’m Mira. I can use your " +
              p.diet.toLowerCase() +
              " menu and journal to suggest a meal, check your progress or help you wind down."}
        </div>
        {p.chat.map((v, i) => (
          <div key={i}>
            <div className="chatDate">{displayDate(v.date)}</div>
            <div className="bubble me">{v.q}</div>
            <div className="bubble">
              {v.a}
              <button aria-label="Read aloud" className="speak" onClick={() => speak(v.a)}>
                <Volume2 />
              </button>
              {v.via && (
                <span className={"via " + v.via}>
                  {v.via === "gemini" ? "Answered by Gemini" : "Local reply"}
                </span>
              )}
            </div>
          </div>
        ))}
        {thinking && (
          <div>
            <div className="bubble me">{thinking}</div>
            <div className="bubble thinking" role="status">
              {hi ? "मीरा सोच रही है…" : "Mira is thinking…"}
            </div>
          </div>
        )}
      </div>
      <div className="compose stack">
        <div className="line chips">
          {starters.map((q) => (
            <button key={q} disabled={!!thinking} onClick={() => void ask(q)}>
              {q}
            </button>
          ))}
        </div>
        {warning && <small role="status">{warning}</small>}
        <form
          className="line composer"
          onSubmit={(e) => {
            e.preventDefault()
            void ask(query)
          }}
        >
          <input
            maxLength={500}
            aria-label="Message Mira"
            placeholder={
              listening ? "Listening…" : hi ? "मीरा से पूछिए…" : "Ask about your meals or habits…"
            }
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button
            className={"icon quiet " + (listening ? "danger" : "")}
            aria-label="Dictate using browser voice service"
            title="Dictate using browser voice service"
            type="button"
            onClick={dictate}
          >
            <Mic />
          </button>
          <button aria-label="Send" className="icon send" disabled={!query.trim() || !!thinking}>
            <Send />
          </button>
        </form>
        {webAccounts && (
          <label className="coachChoice">
            <input
              type="checkbox"
              disabled={!!thinking}
              checked={useGemini}
              onChange={(e) => setUseGemini(e.target.checked)}
            />
            Use Gemini and share my question and journal summary with Google
            <span className={"via " + (useGemini ? "gemini" : "local")}>
              {useGemini ? "Gemini on" : "Local mode"}
            </span>
          </label>
        )}
        <small>
          {useGemini
            ? "Clinical questions use guided local replies."
            : "Mira is using local guided replies."}{" "}
          The last 50 exchanges are saved. Voice uses your browser’s speech services.
        </small>
      </div>
    </section>
  )
}
export function Preferences({
  p,
  account,
  update,
  close,
  makeNew = false,
}: {
  p: Profile
  account: Account
  update: (a: Account) => void
  close: () => void
  makeNew?: boolean
}) {
  const [draft, set] = useState(() => (makeNew ? newProfile() : p))
  const [confirm, setConfirm] = useState(false)
  const field = (key: "name" | "avoid" | "pantry", title: string, placeholder: string) => (
    <label>
      {title}
      <input
        value={draft[key]}
        onChange={(e) => set({ ...draft, [key]: e.target.value })}
        placeholder={placeholder}
        maxLength={key === "name" ? 24 : 160}
        required={makeNew && key === "name"}
        pattern={key === "name" && makeNew ? ".*\\S.*" : undefined}
      />
    </label>
  )
  const save = (next: Account) => {
    update(next)
    close()
  }
  return (
    <form
      className="stack spacious"
      onSubmit={(e) => {
        e.preventDefault()
        const next = { ...draft, name: draft.name.trim() }
        save({
          profiles: makeNew
            ? [...account.profiles, next]
            : account.profiles.map((a) => (a.id === p.id ? next : a)),
          selected: next.id,
        })
      }}
    >
      {field("name", "First name", "Your name")}
      <div className="pair">
        <label>
          Focus
          <select
            value={draft.goal}
            onChange={(e) => set({ ...draft, goal: e.target.value as Profile["goal"] })}
          >
            {goals.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
        <label>
          Food preference
          <select
            value={draft.diet}
            onChange={(e) => set({ ...draft, diet: e.target.value as Profile["diet"] })}
          >
            {diets.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </label>
      </div>
      {field("pantry", "In my kitchen", "e.g. rice, paneer, spinach")}
      {field("avoid", "Ingredients to skip", "e.g. peanuts, wheat")}
      <small>
        Separate ingredients with commas. Filters match written ingredients and aren’t an allergy
        safeguard.
      </small>
      <h3>Daily targets</h3>
      <div className="pair">
        {metricKeys.map((k) => (
          <label key={k}>
            {titles[k]} ({units[k]})
            <input
              required
              type="number"
              min={1}
              max={k === "activity" ? 1440 : 50000}
              value={draft.targets[k] || ""}
              onChange={(e) =>
                set({ ...draft, targets: { ...draft.targets, [k]: +e.target.value } })
              }
            />
          </label>
        ))}
      </div>
      <small>
        Starting values are examples. Set your own targets with a qualified professional if needed.
      </small>
      <button type="submit" className="primary">
        <Check />
        {makeNew ? "Create profile" : "Save preferences"}
      </button>
      {!makeNew && (
        <>
          <button className="text danger" type="button" onClick={() => setConfirm(!confirm)}>
            {account.profiles.length === 1 ? "Reset my profile" : "Delete this profile"}
          </button>
          {confirm && (
            <div className="summary stack">
              Erase this profile, including logs and messages? This cannot be undone.
              <button
                type="button"
                className="danger text"
                onClick={() => {
                  const list = account.profiles.filter((a) => a.id !== p.id)
                  if (!list.length) list.push(newProfile())
                  save({ profiles: list, selected: list[0].id })
                }}
              >
                Confirm deletion
              </button>
            </div>
          )}
        </>
      )}
    </form>
  )
}
export function exportProfile(p: Profile) {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(p, null, 2)], { type: "application/json" }),
  )
  const a = document.createElement("a")
  a.href = url
  a.download = "dayleaf-" + stamp() + ".json"
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
export function Profiles({
  account,
  choose,
  edit,
  add,
}: {
  account: Account
  choose: (id: string) => void
  edit: () => void
  add: () => void
}) {
  return (
    <div className="stack spacious">
      {account.profiles.map((a) => (
        <button key={a.id} className="profileItem line" onClick={() => choose(a.id)}>
          <span className="avatar">{a.name[0]?.toUpperCase() || <UserRound />}</span>
          <span className="stack grow">
            <strong>{a.name || "My profile"}</strong>
            <small>
              {a.goal} · {a.diet}
            </small>
          </span>
          {a.id === account.selected && <Check />}
        </button>
      ))}
      <button onClick={edit} className="primary">
        <SlidersHorizontal /> Edit preferences & targets
      </button>
      {account.profiles.length < 8 && (
        <button onClick={add} className="secondary">
          <UserPlus /> Add a profile
        </button>
      )}
      <small>
        Profiles share one private account. Anyone with access to this account can switch between
        them. Use Dayleaf for general adult wellness only.
      </small>
      <button
        className="text"
        onClick={() => exportProfile(account.profiles.find((a) => a.id === account.selected)!)}
      >
        <Download /> Export current profile
      </button>
    </div>
  )
}
export function CheckIn({ day, save }: { day: Day; save: (a: Partial<Day>) => void }) {
  const [mood, pick] = useState(day.mood)
  return (
    <form
      className="stack spacious"
      onSubmit={(e) => {
        e.preventDefault()
        const data = new FormData(e.currentTarget)
        const val = (key: string) => (data.get(key) ? Number(data.get(key)) : undefined)
        save({ mood, sleep: val("sleep"), weight: val("weight") })
      }}
    >
      <strong>How are you feeling?</strong>
      <div className="line chips">
        {["Low", "Tired", "Okay", "Good", "Great"].map((m) => (
          <button
            key={m}
            type="button"
            className={mood === m ? "picked" : ""}
            onClick={() => pick(mood === m ? undefined : m)}
          >
            {m}
          </button>
        ))}
      </div>
      <div className="pair">
        <label>
          Sleep (hours)
          <input
            name="sleep"
            type="number"
            defaultValue={day.sleep}
            min={0}
            max={24}
            step=".1"
            placeholder="Optional"
          />
        </label>
        <label>
          Weight (kg)
          <input
            name="weight"
            type="number"
            defaultValue={day.weight}
            min={1}
            max={700}
            step=".1"
            placeholder="Optional"
          />
        </label>
      </div>
      <button className="primary">Save check-in</button>
    </form>
  )
}
type Trend = Metric | "weight" | "sleep"
export function Progress({
  p,
  date,
  change,
  today,
  log,
  check,
  edit,
  view,
}: {
  p: Profile
  date: string
  today: string
  change: (key: string) => void
  log: () => void
  check: () => void
  edit: () => void
  view: (m: Day["meals"][number]) => void
}) {
  const [stat, setStat] = useState<Trend>("kcal")
  const week = Array.from({ length: 7 }, (_, i) => offset(today, i - 6))
  const values = week.map((k) => {
    const d = dayFor(p, k)
    return stat === "weight" || stat === "sleep" ? d[stat] : totals(d)[stat]
  })
  const max = Math.max(...values.map((v) => v ?? 0), 1)
  const unit = stat === "weight" ? "kg" : stat === "sleep" ? "h" : units[stat]
  const day = dayFor(p, date)
  const three = use3D()
  const [chart, setChart] = useState<HTMLDivElement | null>(null)
  const [layout, setLayout] = useState<(BarLayout & { top: number }) | null>(null)
  useEffect(() => {
    const el = chart
    if (!el || !three.enabled) return
    const measure = () => {
      const box = el.getBoundingClientRect()
      const tracks = [...el.querySelectorAll<HTMLElement>(".track")].map((t) =>
        t.getBoundingClientRect(),
      )
      if (!tracks.length || !box.width) return
      setLayout({
        centers: tracks.map((t) => t.left + t.width / 2 - box.left - box.width / 2),
        width: Math.min(tracks[0].width * 1.15, 34),
        height: tracks[0].height,
        top: tracks[0].top - box.top,
      })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [chart, three.enabled])
  return (
    <div className="stack spacious">
      <section className="card">
        <div className="line between">
          <h2>Last 7 days</h2>
          <select
            className="smallSelect"
            value={stat}
            onChange={(e) => setStat(e.target.value as Trend)}
          >
            {Object.entries({ ...titles, weight: "Weight", sleep: "Sleep" }).map(([k, t]) => (
              <option key={k} value={k}>
                {t} ({({ ...units, weight: "kg", sleep: "h" } as Record<string, string>)[k]})
              </option>
            ))}
          </select>
        </div>
        <div ref={setChart} className={"chart" + (three.enabled && layout ? " has3d" : "")}>
          {three.enabled && layout && (
            <div
              className="bars3d"
              aria-hidden
              style={{ top: layout.top - 24, height: layout.height + 34 }}
            >
              <Scene>
                <WeekBars
                  layout={{ ...layout, shift: -7 }}
                  values={values}
                  selected={week.indexOf(date)}
                  onSelect={(i) => change(week[i])}
                  still={three.still}
                  events={chart}
                />
              </Scene>
            </div>
          )}
          {week.map((key, i) => (
            <button
              className={date === key ? "highlight" : ""}
              key={key}
              onClick={() => change(key)}
            >
              <b>{values[i] != null ? fmt(values[i]!) : "–"}</b>
              <div className="track">
                <i style={{ height: ((values[i] ?? 0) / max) * 100 + "%" }} />
              </div>
              <small>{displayDate(key, { weekday: "short" })}</small>
            </button>
          ))}
        </div>
        <small>Daily entries in {unit}. Select a day to see your journal.</small>
      </section>
      <section className="card journal">
        <div className="line between wrap">
          <h2>{date === today ? "Today’s journal" : displayDate(date)}</h2>
          <input
            aria-label="Journal date"
            type="date"
            className="smallSelect"
            value={date}
            max={today}
            min="2000-01-01"
            onChange={(e) => {
              if (e.target.value && e.target.validity.valid) change(e.target.value)
            }}
          />
        </div>
        <div className="statsGrid">
          {metricKeys.map((k) => (
            <div key={k}>
              <small>{titles[k]}</small>
              <strong>
                {fmt(totals(day)[k])} {units[k]}
              </strong>
            </div>
          ))}
        </div>
        <div className="line between wrap rowline">
          <p>
            {day.mood || "Mood not logged"} · {day.sleep ?? "–"} h sleep · {day.weight ?? "–"} kg
          </p>
          <button className="subtle" onClick={check}>
            Check in
          </button>
        </div>
        <div className="line between wrap rowline">
          <p>
            {day.done.length} {day.done.length === 1 ? "habit" : "habits"} completed
          </p>
          <button className="subtle" onClick={edit}>
            Water & activity
          </button>
        </div>
        {day.meals.map((m) => (
          <button key={m.id} className="line between full rowline" onClick={() => view(m)}>
            <strong>
              {m.name} × {m.qty}
            </strong>
            <small>{fmt(m.kcal * m.qty)} kcal · Edit</small>
          </button>
        ))}
        {!day.meals.length && <p>No meals logged on this day.</p>}
        <button className="secondary" onClick={log}>
          Add a meal
        </button>
      </section>
    </div>
  )
}
