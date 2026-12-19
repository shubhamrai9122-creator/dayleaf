"use client"
import { useState, useRef, useEffect } from "react"
import {
  Sun,
  Leaf,
  Plus,
  CalendarDays,
  House,
  ChartNoAxesColumn,
  Sparkles,
  UserRound,
  Settings,
  ChevronDown,
  Flame,
  Beef,
  Droplet,
  Footprints,
  Check,
  PersonStanding,
  Moon,
  Wind,
  Pencil,
  Trash2,
  CircleCheck,
  SlidersHorizontal,
  Play,
  HeartPulse,
  CircleAlert,
  CloudCheck,
} from "lucide-react"
import {
  type Account,
  type Profile,
  type Day,
  type Food,
  type Meal,
  foods,
  slots,
  newProfile,
  dayFor,
  totals,
  stamp,
  dateAt,
  offset,
  displayDate,
  uid,
  fmt,
  currentSlot,
  metricKeys,
  titles,
  units,
} from "./model"
import { Breathing, Modal, MealList, DishInfo, Library, MealForm } from "./ui"
import { Coach, Preferences, Profiles, CheckIn, Progress, exportProfile } from "./views"
import { HeroScene, Scene, use3D, use3DSetting } from "./three"
import { useTilt } from "./tilt"
import { authenticate, isDemo, loadJournal, saveJournal, SignInRequired, webAccounts } from "./journal"
import Access, { DeleteAccount } from "./access"

type Tab = "Today" | "Meal plan" | "Coach" | "Progress"
const tabs = [
  ["Today", House],
  ["Meal plan", CalendarDays],
  ["Coach", Sparkles],
  ["Progress", ChartNoAxesColumn],
] as const
type Overlay =
  | "profiles"
  | "prefs"
  | "new"
  | "meal"
  | "dish"
  | "swap"
  | "water"
  | "activity"
  | "check"
  | "breathe"
  | "editHabits"
  | "amounts"
type Pop = { kind: Overlay; slot?: number; food?: Food; entry?: Meal }
const metricIcons = { kcal: Flame, protein: Beef, water: Droplet, activity: Footprints }
const habitIcons = { stretch: PersonStanding, walk: Footprints, calm: Wind, bed: Moon }
const statusNames = {
  saved: "Saved privately",
  saving: "Saving…",
  error: "Unsaved changes",
}
const home = "Today"

export default function Home() {
  const demo = isDemo()
  const [data, setData] = useState<Account | null>(null)
  const [error, setError] = useState("")
  const [status, setStatus] = useState<keyof typeof statusNames>("saved")
  const [signedOut, setSignedOut] = useState(false)
  const [username, setUsername] = useState("")
  const [leaving, setLeaving] = useState(false)
  const journalId = useRef<string | undefined>(undefined)
  const revision = useRef(0),
    pending = useRef<Account | null>(null),
    saving = useRef(false)
  const [today, setToday] = useState("")
  const [date, change] = useState("")
  const [tab, setTab] = useState<Tab>(home)
  const [pop, setPop] = useState<Pop | null>(null)
  const [toast, setToast] = useState("")
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const [hour, setHour] = useState(12)
  const three = use3D()
  const [threeOn, setThree] = use3DSetting()
  const tilt = useTilt(!three.still)
  useEffect(() => {
    const key = stamp()
    setToday(key)
    change(key)
    setHour(new Date().getHours())
    const tick = setInterval(() => {
      setHour(new Date().getHours())
      setToday((old) => {
        if (old !== stamp()) {
          change(stamp())
          setPop(null)
        }
        return stamp()
      })
    }, 30000)
    const warn = (e: BeforeUnloadEvent) => {
      if (pending.current || saving.current) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    window.addEventListener("beforeunload", warn)
    const abort = new AbortController()
    const channel =
      webAccounts && typeof BroadcastChannel !== "undefined"
        ? new BroadcastChannel("dayleaf-access")
        : null
    if (channel) channel.onmessage = () => window.location.reload()
    function restored(e: PageTransitionEvent) {
      if (e.persisted) window.location.reload()
    }
    window.addEventListener("pageshow", restored)
    loadJournal(abort.signal)
      .then((res) => {
        if (abort.signal.aborted) return
        revision.current = res.revision
        journalId.current = res.journalId
        setUsername(res.username || "")
        const initial = newProfile(res.firstName || "")
        setData(res.account || { profiles: [initial], selected: initial.id })
      })
      .catch((e) => {
        if (abort.signal.aborted) return
        if (e instanceof SignInRequired) setSignedOut(true)
        else setError(e.message)
      })
    return () => {
      clearInterval(tick)
      clearTimeout(timer.current)
      window.removeEventListener("beforeunload", warn)
      channel?.close()
      window.removeEventListener("pageshow", restored)
      abort.abort()
    }
  }, [])
  async function flush() {
    if (saving.current) return
    saving.current = true
    setStatus("saving")
    setError("")
    try {
      while (pending.current) {
        const snapshot: Account = pending.current
        revision.current = await saveJournal(snapshot, revision.current, journalId.current)
        if (snapshot === pending.current) pending.current = null
      }
      setStatus("saved")
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to save.")
      setStatus("error")
    } finally {
      saving.current = false
    }
  }
  function update(a: Account) {
    setData(a)
    pending.current = a
    void flush()
  }
  function notify(t: string) {
    clearTimeout(timer.current)
    setToast(t)
    timer.current = setTimeout(() => setToast(""), 2400)
  }
  async function signOut() {
    if (saving.current || pending.current || leaving) return
    setLeaving(true)
    try {
      await authenticate("logout")
    } catch (e) {
      setLeaving(false)
      setPop(null)
      setError(e instanceof Error ? e.message : "Sign out failed.")
    }
  }
  if (signedOut) return <Access />
  if (!data || !today)
    return (
      <main className="loading">
        <img src="/favicon.svg" alt="" />
        <h1 className="loadingName">Dayleaf</h1>
        {error ? (
          <>
            <p>{error}</p>
            <button className="primary" onClick={() => location.reload()}>
              Try again
            </button>
          </>
        ) : (
          <p>Opening your journal…</p>
        )}
      </main>
    )
  const p = data.profiles.find((x) => x.id === data.selected) ?? data.profiles[0]
  const save = (patch: Partial<Profile>) =>
    update({
      ...data,
      profiles: data.profiles.map((x) => (x.id === p.id ? { ...p, ...patch } : x)),
    })
  const d = dayFor(p, tab === home ? today : date)
  const key = tab === home ? today : date
  const saveDay = (patch: Partial<Day>) => save({ days: { ...p.days, [key]: { ...d, ...patch } } })
  const total = totals(d)
  const show = (kind: Overlay) => setPop({ kind }),
    close = () => setPop(null)
  const navigate = (t: Tab) => {
    change(today)
    setTab(t)
    close()
    window.scrollTo(0, 0)
  }
  const log = (slot = currentSlot(), food?: Food, entry?: Meal) =>
    setPop({ kind: "meal", slot, food, entry })
  const swap = (slot: number) => setPop({ kind: "swap", slot })
  const open = (food: Food, slot: number) => setPop({ kind: "dish", food, slot })
  const mark = (id: string, done: boolean) =>
    saveDay({ done: done ? [...new Set([...d.done, id])] : d.done.filter((k) => k !== id) })
  const count = p.habits.filter((h) => d.done.includes(h.id)).length
  const select = (id: string) => {
    update({ ...data, selected: id })
    navigate(home)
  }
  const title = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening"
  const slot = pop?.slot ?? 0
  const kind = pop?.kind
  const labels: Record<Overlay, string> = {
    profiles: "Your profiles",
    prefs: "Preferences",
    new: "New profile",
    meal: pop?.entry ? "Edit meal" : "Log meal",
    dish: pop?.food?.name || "Dish",
    swap: "Swap " + slots[slot].toLowerCase(),
    water: "Log water",
    activity: "Log activity",
    check: "Daily check-in",
    breathe: "Mindful minute",
    editHabits: "Edit daily habits",
    amounts: "Daily totals",
  }
  const meals = <MealList p={p} date={key} log={log} open={open} swap={swap} />
  const greeting = p.name ? ", " + p.name : ""
  return (
    <>
      <header>
        <div className="shell line between">
          <button className="brand line" onClick={() => navigate(home)}>
            <img src="/favicon.svg" alt="" />
            Dayleaf
          </button>
          <nav>
            {tabs.map(([name, Icon]) => (
              <button
                className={name === tab ? "active" : ""}
                aria-current={name === tab ? "page" : undefined}
                key={name}
                onClick={() => navigate(name)}
              >
                <Icon />
                {name}
              </button>
            ))}
          </nav>
          <div className="line users">
            <button
              className="icon quiet settings"
              title="Preferences"
              aria-label="Preferences"
              onClick={() => show("prefs")}
            >
              <Settings />
            </button>
            <button
              className="line profile"
              aria-label="Switch profile or export data"
              onClick={() => show("profiles")}
            >
              <span className="avatar">
                {p.name ? p.name.charAt(0).toUpperCase() : <UserRound />}
              </span>
              <ChevronDown />
            </button>
          </div>
        </div>
      </header>
      <main className="shell" key={p.id}>
        {error && (
          <div className="warn line wrap" role="alert">
            <CircleAlert />
            {error}
            <button onClick={() => void flush()}>Retry</button>
            <button onClick={() => exportProfile(p)}>Export</button>
            <button onClick={() => location.reload()}>Reload</button>
          </div>
        )}
        {tab === home && (
          <>
            <section className={"hero" + (three.enabled ? " has3d" : "")}>
              {three.enabled && (
                <div className="hero3d" aria-hidden>
                  <Scene>
                    <HeroScene
                      filled={slots.map((_, i) => d.meals.some((m) => m.slot === i))}
                      habits={p.habits.length ? count / p.habits.length : 0}
                      onPlate={() => log()}
                      still={three.still}
                    />
                  </Scene>
                </div>
              )}
              <div className="heroContent">
                <div className="dayLabel line">
                  <Sun />
                  {displayDate(today)}
                </div>
                <h1>
                  {title}
                  {greeting}
                </h1>
                <p>
                  {d.meals.length
                    ? new Set(d.meals.map((m) => m.slot)).size === 4
                      ? "All four meals logged. Your journal is up to date."
                      : new Set(d.meals.map((m) => m.slot)).size +
                        " of 4 meals logged. Keep up the rhythm."
                    : "Your meal plan and daily habits are ready."}
                </p>
                <div className="line ctas">
                  <button className="primary" onClick={() => log()}>
                    <Plus />
                    Log meal
                  </button>
                  <button className="secondary" onClick={() => navigate("Coach")}>
                    <Sparkles />
                    Ask coach
                  </button>
                </div>
              </div>
            </section>
            <div className="metrics">
              {metricKeys.map((k) => {
                const Icon = metricIcons[k],
                  n = total[k],
                  g = p.targets[k]
                const go = () => (k === "kcal" || k === "protein" ? log() : show(k))
                return (
                  <section className={"card stat " + k} key={k} {...tilt}>
                    <div className="line between">
                      <div className="line metricHead">
                        <span className="tint">
                          <Icon />
                        </span>
                        {titles[k]}
                      </div>
                      <button
                        className="icon smallPlus"
                        aria-label={"Log " + titles[k]}
                        onClick={go}
                      >
                        <Plus />
                      </button>
                    </div>
                    <button
                      className="values"
                      title="View or edit daily totals"
                      onClick={() =>
                        k === "kcal" || k === "protein" ? navigate("Progress") : show("amounts")
                      }
                    >
                      <b>{fmt(n)}</b> / {fmt(g)} {units[k]}
                    </button>
                    <div className="progress">
                      <i style={{ width: Math.min(100, (n / g) * 100) + "%" }} />
                    </div>
                  </section>
                )
              })}
            </div>
            <div className="dashboard">
              <section className="card mealsCard">
                <div className="line between sectionTitle">
                  <h2>Today’s meals</h2>
                  <button className="subtle line" onClick={() => navigate("Meal plan")}>
                    <CalendarDays />
                    View plan
                  </button>
                </div>
                {meals}
              </section>
              <div className="stack side">
                <section className="card habits">
                  <div className="line between sectionTitle">
                    <div className="line">
                      <h2>Daily habits</h2>
                      <span className="badge">
                        {count}/{p.habits.length}
                      </span>
                    </div>
                    <button
                      onClick={() => show("editHabits")}
                      className="icon quiet"
                      aria-label="Edit daily habits"
                    >
                      <Pencil />
                    </button>
                  </div>
                  {p.habits.map(({ id, name }, i) => {
                    const Icon = habitIcons[id as keyof typeof habitIcons] ?? Leaf
                    const done = d.done.includes(id)
                    return (
                      <div className="habit line" key={id}>
                        <button
                          className={"line grow habitMain " + (done ? "completed" : "")}
                          onClick={() =>
                            id === "calm" && !done ? show("breathe") : mark(id, !done)
                          }
                        >
                          <span className={"tint h" + (i % 4)}>
                            <Icon />
                          </span>
                          {name}
                        </button>
                        {id === "calm" && (
                          <button
                            className="icon quiet play"
                            aria-label="Start breathing timer"
                            onClick={() => show("breathe")}
                          >
                            <Play />
                          </button>
                        )}
                        <button
                          role="checkbox"
                          aria-checked={done}
                          aria-label={name}
                          className={"ring " + (done ? "done" : "")}
                          onClick={() => mark(id, !done)}
                        >
                          {done && <Check />}
                        </button>
                      </div>
                    )
                  })}
                  {!p.habits.length && (
                    <button className="text" onClick={() => show("editHabits")}>
                      <Plus /> Add a habit
                    </button>
                  )}
                </section>
                <button className="card checkin line" onClick={() => show("check")}>
                  <div className="stack grow">
                    <strong>Daily check-in</strong>
                    <small>
                      {d.mood || d.weight != null || d.sleep != null
                        ? [
                            d.mood,
                            d.sleep != null ? d.sleep + " h sleep" : "",
                            d.weight ? d.weight + " kg" : "",
                          ]
                            .filter(Boolean)
                            .join(" · ")
                        : "Record your mood, sleep and weight"}
                    </small>
                  </div>
                  <span className="icon">
                    <HeartPulse />
                  </span>
                </button>
              </div>
            </div>
          </>
        )}
        {tab === "Meal plan" && (
          <>
            <div className="pageTitle line between wrap">
              <div>
                <h1>Meal plan</h1>
                <p>
                  {p.diet} · {p.goal}
                </p>
              </div>
              <button className="secondary" onClick={() => show("prefs")}>
                <SlidersHorizontal /> Preferences
              </button>
            </div>
            <div className="dashboard planGrid">
              <div className="card mealsCard">
                <div className="line between sectionTitle">
                  <h2>{displayDate(date)}</h2>
                  <button className="subtle" onClick={() => change(today)}>
                    Today
                  </button>
                </div>
                <div className="week">
                  {Array.from({ length: 7 }, (_, i) => offset(today, i)).map((day) => (
                    <button
                      key={day}
                      className={day === date ? "picked" : ""}
                      onClick={() => change(day)}
                    >
                      <small>{displayDate(day, { weekday: "short" })}</small>
                      <b>{dateAt(day).getDate()}</b>
                    </button>
                  ))}
                </div>
                {meals}
              </div>
              <div className="card library">
                <div className="line sectionTitle">
                  <h2>Recipe library</h2>
                </div>
                <Library p={p} choose={(f) => open(f, f.slots[0])} />
                <small>
                  Pick a recipe to see ingredients and save favourites. Use Swap on a meal to change
                  your plan. Logged meals stay in the journal.
                </small>
              </div>
            </div>
          </>
        )}
        {tab === "Coach" && (
          <div className="narrow">
            <Coach p={p} save={save} today={today} />
          </div>
        )}
        {tab === "Progress" && (
          <div className="narrow">
            <div className="pageTitle line between wrap">
              <h1>Progress</h1>
              <button className="secondary" onClick={() => show("prefs")}>
                <SlidersHorizontal />
                Edit targets
              </button>
            </div>
            <Progress
              p={p}
              date={date}
              today={today}
              change={change}
              check={() => show("check")}
              edit={() => show("amounts")}
              log={() => log()}
              view={(m) => log(m.slot, foods[m.food], m)}
            />
          </div>
        )}
        <footer className="line between wrap">
          <small className="line">
            <CloudCheck />
            {demo ? "Demo journal, saved only in this browser" : statusNames[status]}
            {demo && (
              <>
                {" · "}
                <button onClick={() => void signOut()}>Leave demo</button>
              </>
            )}
          </small>
          <small>
            Nutrition estimates are approximate. Targets are editable.{" "}
            <button onClick={() => show("prefs")}>Preferences</button>
            {" · "}
            <button aria-pressed={threeOn} onClick={() => setThree(!threeOn)}>
              3D scenes {threeOn ? "on" : "off"}
            </button>
            {" · "}
            <a href="https://github.com/shubhamrai9122-creator/dayleaf" target="_blank" rel="noreferrer">
              GitHub
            </a>
            {" · "}
            For general wellness, not medical advice.
          </small>
        </footer>
      </main>
      {pop && kind && (
        <Modal key={kind} title={labels[kind]} onClose={close}>
          {kind === "profiles" && (
            <>
              <Profiles
                account={data}
                choose={select}
                edit={() => show("prefs")}
                add={() => show("new")}
              />
              {webAccounts && (
                <div className="accountEnd line between">
                  <small>
                    Signed in as <strong>{username}</strong>
                  </small>
                  <button
                    className="secondary"
                    onClick={() => void signOut()}
                    disabled={leaving || status !== "saved"}
                  >
                    {leaving ? "Signing out…" : "Sign out"}
                  </button>
                </div>
              )}
              {webAccounts && status !== "saved" && (
                <small>Finish saving before signing out.</small>
              )}
              {webAccounts && (
                <DeleteAccount username={username} disabled={status !== "saved" || leaving} />
              )}
            </>
          )}
          {(kind === "prefs" || kind === "new") && (
            <Preferences
              p={p}
              account={data}
              close={() => {
                kind === "new" ? navigate(home) : close()
                notify("Profile saved")
              }}
              update={update}
              makeNew={kind === "new"}
            />
          )}
          {kind === "meal" && (
            <MealForm
              p={p}
              slot={slot}
              food={pop.food}
              item={pop.entry}
              date={key}
              onSave={(m) => {
                saveDay({
                  meals: pop.entry ? d.meals.map((x) => (x.id === m.id ? m : x)) : [...d.meals, m],
                })
                close()
                notify(pop.entry ? "Meal updated" : "Meal logged")
              }}
              remove={() => {
                saveDay({ meals: d.meals.filter((x) => x.id !== pop.entry?.id) })
                close()
                notify("Meal removed")
              }}
            />
          )}
          {kind === "dish" && pop.food && (
            <DishInfo
              f={pop.food}
              date={key}
              p={p}
              save={save}
              log={() => log(slot, pop.food)}
              swap={() => swap(slot)}
            />
          )}
          {kind === "swap" && (
            <Library
              p={p}
              slot={slot}
              choose={(f) => {
                saveDay({ swaps: { ...d.swaps, [slot]: f.id } })
                close()
                notify("Plan updated")
              }}
            />
          )}
          {kind === "check" && (
            <CheckIn
              day={d}
              save={(a) => {
                saveDay(a)
                close()
                notify("Check-in saved")
              }}
            />
          )}
          {kind === "breathe" && (
            <Breathing
              done={() => {
                mark("calm", true)
                close()
                notify("Mindful minute complete")
              }}
            />
          )}
          {kind === "editHabits" && (
            <Habits
              habits={p.habits}
              submit={(habits) => {
                save({
                  habits,
                  days: {
                    ...p.days,
                    [key]: { ...d, done: d.done.filter((id) => habits.some((h) => h.id === id)) },
                  },
                })
                close()
              }}
            />
          )}
          {(kind === "activity" || kind === "water" || kind === "amounts") && (
            <Amounts
              kind={kind}
              d={d}
              edit={() => show("amounts")}
              save={(patch) => {
                saveDay(patch)
                close()
                notify("Journal updated")
              }}
            />
          )}
        </Modal>
      )}
      {toast && (
        <div role="status" className="toast line">
          <CircleCheck />
          {toast}
        </div>
      )}
    </>
  )
}

function Amounts({
  d,
  kind,
  edit,
  save,
}: {
  d: Day
  kind: "water" | "activity" | "amounts"
  edit: () => void
  save: (v: Partial<Day>) => void
}) {
  const water = kind === "water"
  const [val, choose] = useState(water ? "250" : "15")
  if (kind === "amounts")
    return (
      <form
        className="stack spacious"
        onSubmit={(e) => {
          e.preventDefault()
          const form = new FormData(e.currentTarget)
          save({ water: Number(form.get("water")), activity: Number(form.get("activity")) })
        }}
      >
        <label>
          Water (ml)
          <input name="water" type="number" min={0} max={50000} required defaultValue={d.water} />
        </label>
        <label>
          Activity (min)
          <input
            name="activity"
            type="number"
            min={0}
            max={1440}
            required
            defaultValue={d.activity}
          />
        </label>
        <button className="primary">Save totals</button>
      </form>
    )
  return (
    <form
      className="stack spacious"
      onSubmit={(e) => {
        e.preventDefault()
        save({ [kind]: d[kind] + Number(val) })
      }}
    >
      <div className="line between">
        <small>
          Logged · {fmt(d[kind])} {units[kind]}
        </small>
        <button type="button" className="subtle" onClick={edit}>
          Correct total
        </button>
      </div>
      <div className="chips line">
        {(water ? [150, 250, 350, 500] : [5, 15, 30, 60]).map((n) => (
          <button
            className={+val === n ? "picked" : ""}
            type="button"
            key={n}
            onClick={() => choose(String(n))}
          >
            {n} {units[kind]}
          </button>
        ))}
      </div>
      <label>
        Amount to add ({units[kind]})
        <input
          type="number"
          value={val}
          required
          min={1}
          max={(water ? 50000 : 1440) - d[kind]}
          onChange={(e) => choose(e.target.value)}
        />
      </label>
      <button className="primary" disabled={!+val}>
        <Plus />
        Add {val} {units[kind]}
      </button>
    </form>
  )
}
function Habits({
  habits,
  submit,
}: {
  habits: Profile["habits"]
  submit: (h: Profile["habits"]) => void
}) {
  const [list, set] = useState(habits),
    [name, type] = useState("")
  const add = () => {
    if (name.trim() && list.length < 20) {
      set([...list, { name: name.trim(), id: uid() }])
      type("")
    }
  }
  return (
    <div className="stack spacious">
      {list.map((h) => (
        <div className="line between" key={h.id}>
          <strong>{h.name}</strong>
          <button
            className="icon quiet danger"
            aria-label={"Remove " + h.name}
            onClick={() => set(list.filter((a) => a !== h))}
          >
            <Trash2 />
          </button>
        </div>
      ))}
      {list.length < 20 && (
        <form
          className="line"
          onSubmit={(e) => {
            e.preventDefault()
            add()
          }}
        >
          <input
            maxLength={80}
            placeholder="New daily habit"
            value={name}
            onChange={(e) => type(e.target.value)}
          />
          <button type="submit" className="icon" aria-label="Add habit">
            <Plus />
          </button>
        </form>
      )}
      {!list.some((h) => h.id === "calm") && list.length < 20 && (
        <button
          className="subtle"
          onClick={() => set([...list, { id: "calm", name: "Mindful minute" }])}
        >
          Restore breathing timer
        </button>
      )}
      <button
        className="primary"
        onClick={() =>
          submit(
            name.trim() && list.length < 20 ? [...list, { name: name.trim(), id: uid() }] : list,
          )
        }
      >
        Save habits
      </button>
    </div>
  )
}
