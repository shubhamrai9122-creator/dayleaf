"use client"
import { useEffect, useRef, useState, type ReactNode } from "react"
import {
  X,
  Utensils,
  Plus,
  Minus,
  Camera,
  Search,
  Check,
  Heart,
  Timer,
  Trash2,
  Play,
  Pause,
  RotateCcw,
  Salad,
  Sparkles,
  ArrowLeftRight,
} from "lucide-react"
import {
  type Food,
  type Meal,
  type Day,
  type Profile,
  slots,
  foods,
  allowed,
  searchText,
  uid,
  fmt,
  displayDate,
  dayFor,
  plan,
  stamp,
} from "./model"
import { photoMatches } from "./coach"
import { BreathOrb, Scene, use3D } from "./three"

export function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose()
      }}
    >
      <div className="sheet">
        <div className="line between top">
          <h2>{title}</h2>
          <button className="icon quiet" aria-label="Close" onClick={onClose}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function Photo({ id }: { id: number }) {
  if (id >= 16 && id < 20)
    return (
      <span
        className="photo"
        aria-hidden
        style={{
          backgroundImage: "url(/extras.jpg)",
          backgroundSize: "200% 200%",
          backgroundPosition: (id % 2) * 100 + "% " + Math.floor((id - 16) / 2) * 100 + "%",
        }}
      />
    )
  return id >= 0 && id < 16 ? (
    <span
      className="photo"
      aria-hidden
      style={{
        backgroundPosition: ((id % 4) * 100) / 3 + "% " + (Math.floor(id / 4) * 100) / 3 + "%",
      }}
    />
  ) : (
    <span className="photo noImg">
      <Utensils />
    </span>
  )
}
export function MealList({
  p,
  date,
  open,
  log,
  swap,
}: {
  p: Profile
  date: string
  open: (f: Food, i: number) => void
  log: (i: number, f?: Food, m?: Meal) => void
  swap: (i: number) => void
}) {
  const choices = plan(p, date)
  const daily = dayFor(p, date)
  return (
    <div className="meals">
      {slots.map((name, i) => {
        const entries = daily.meals.filter((m) => m.slot === i),
          f = choices[i]
        const planned = !entries.length
        return (
          <div className="mealGroup" key={i}>
            {(planned ? [null] : entries).map((m) => {
              const food = m ? foods[m.food] : f
              const click = () => (m ? log(i, food, m) : f ? open(f, i) : swap(i))
              return (
                <div className="mealRow" key={m?.id || name}>
                  <button onClick={click} className="mealName line grow">
                    <Photo id={food?.id ?? -1} />
                    <div className="stack grow">
                      <span className="mini">
                        {name}
                        {m && (
                          <span className="logged">
                            <Check /> Logged
                          </span>
                        )}
                      </span>
                      <strong>{m?.name ?? f?.name ?? "Choose a meal"}</strong>
                      <small>
                        {m
                          ? fmt(m.qty) + " × " + (food?.portion ?? "serving")
                          : f
                            ? f.mins + " min"
                            : "Adjust food preferences"}
                        {(m || f) &&
                          "  ·  " +
                            fmt(m ? Math.round(m.kcal * m.qty) : f!.kcal) +
                            " kcal  ·  " +
                            fmt(m ? Math.round(m.protein * m.qty * 10) / 10 : f!.protein) +
                            " g protein"}
                      </small>
                    </div>
                  </button>
                  {planned ? (
                    <div className="line actions">
                      <button
                        title="Swap dish"
                        aria-label={"Swap " + name}
                        onClick={() => swap(i)}
                        className="icon quiet swap"
                      >
                        <ArrowLeftRight />
                      </button>
                      {date <= stamp() && (
                        <button
                          className="icon roundAdd"
                          aria-label={"Log " + name}
                          onClick={() => log(i, f)}
                        >
                          <Plus />
                        </button>
                      )}
                    </div>
                  ) : (
                    <button className="subtle" onClick={click}>
                      Edit
                    </button>
                  )}
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

export function DishInfo({
  f,
  p,
  save,
  log,
  swap,
  date,
}: {
  f: Food
  p: Profile
  save: (a: Partial<Profile>) => void
  log: () => void
  swap: () => void
  date: string
}) {
  const liked = p.likes.includes(f.id)
  return (
    <div className="stack spacious">
      <div className="feature line">
        <Photo id={f.id} />
        <div className="stack grow">
          <strong>{f.portion}</strong>
          <small>
            {f.kcal} kcal · {f.protein} g protein
          </small>
          <small className="line">
            <Timer />
            {f.mins} min
          </small>
        </div>
        <button
          className={"icon " + (liked ? "fave" : "")}
          aria-label={liked ? "Remove favourite" : "Favourite"}
          onClick={() =>
            save({ likes: liked ? p.likes.filter((id) => id !== f.id) : [...p.likes, f.id] })
          }
        >
          <Heart fill={liked ? "currentColor" : "none"} />
        </button>
      </div>
      <section>
        <h3>Ingredients</h3>
        <p>{f.ingredients}</p>
      </section>
      <section>
        <h3>How to make it</h3>
        <p>{f.method}</p>
      </section>
      <small>
        Times assume cooked beans and grains or prepared batter where listed. Nutrients vary by
        portion and recipe. Check ingredients for allergens.
      </small>
      <div className="line">
        <button className="secondary grow" onClick={swap}>
          <ArrowLeftRight /> Swap dish
        </button>
        {date <= stamp() && (
          <button className="primary grow" onClick={log}>
            <Plus />
            Log meal
          </button>
        )}
      </div>
    </div>
  )
}
export function Library({
  p,
  slot,
  choose,
  photo = false,
}: {
  p: Profile
  slot?: number
  choose: (f: Food) => void
  photo?: boolean
}) {
  const [q, setQ] = useState(""),
    [liked, setLiked] = useState(false)
  const [matches, setMatches] = useState<Food[] | null>(null),
    [message, setMessage] = useState("")
  const file = useRef<HTMLInputElement>(null)
  const catalogue = allowed(p).filter((f) => slot == null || f.slots.includes(slot))
  const list = catalogue.filter(
    (f) => (!liked || p.likes.includes(f.id)) && searchText(f).includes(q.trim().toLowerCase()),
  )
  function row(f: Food) {
    return (
      <button className="line foodChoice" key={f.id} onClick={() => choose(f)} type="button">
        <Photo id={f.id} />
        <span className="grow stack">
          <strong>{f.name}</strong>
          <small>
            {f.kcal} kcal · {f.protein} g protein · {f.mins} min
          </small>
        </span>
        {p.likes.includes(f.id) && <Heart className="liked" />}
        <Plus />
      </button>
    )
  }
  return (
    <div className="stack spacious">
      {photo && (
        <>
          <input
            type="file"
            hidden
            accept="image/*"
            ref={file}
            onChange={async (e) => {
              const image = e.target.files?.[0]
              if (!image) return
              e.target.value = ""
              setMessage("Comparing dishes…")
              try {
                const results = await photoMatches(image, p)
                setMatches(results)
                setMessage(
                  results.length
                    ? "Closest visual matches. Check the dish and portion before saving."
                    : "No matching dishes. Try a custom entry.",
                )
              } catch {
                setMessage("Couldn’t read this photo. Try a smaller JPEG or PNG under 15 MB.")
                setMatches(null)
              }
            }}
          />
          <button className="secondary full" type="button" onClick={() => file.current?.click()}>
            <Camera /> Choose a meal photo
          </button>
          <small role="status">
            {message ||
              "Photo matching compares colours with up to 20 dishes on this device. Your photo stays here."}
          </small>
          {matches && <div className="matched">{matches.map(row)}</div>}
        </>
      )}
      <div className="line">
        <label className="search line grow">
          <Search />
          <input
            type="search"
            value={q}
            placeholder="Find a dish or ingredient"
            onChange={(e) => setQ(e.target.value)}
          />
        </label>
        <button
          className={"icon " + (liked ? "fave" : "")}
          type="button"
          onClick={() => setLiked(!liked)}
          aria-label="Favourites only"
          aria-pressed={liked}
        >
          <Heart fill={liked ? "currentColor" : "none"} />
        </button>
      </div>
      <div className="choices">
        {list.map(row)}
        {!list.length && (
          <p>
            {liked
              ? "Tap the heart on a recipe to save it."
              : "No dishes found. Try a different search or edit your food preferences."}
          </p>
        )}
      </div>
    </div>
  )
}
type MealProps = {
  p: Profile
  slot: number
  food?: Food
  item?: Meal
  date: string
  onSave: (m: Meal) => void
  remove: () => void
}
export function MealForm({ p, slot, food, item, date, onSave, remove }: MealProps) {
  const [kind, setKind] = useState(item || food ? "entry" : "pick")
  const [s, setS] = useState(slot),
    [qty, setQty] = useState(String(item?.qty ?? 1)),
    [f, setF] = useState(food)
  const [name, setName] = useState(item?.name ?? food?.name ?? "")
  const [kcal, setKcal] = useState(String(item?.kcal ?? food?.kcal ?? "")),
    [prot, setProt] = useState(String(item?.protein ?? food?.protein ?? ""))
  const [deleting, setDeleting] = useState(false)
  function select(dish?: Food) {
    setF(dish)
    setName(dish?.name || "")
    setKcal(dish ? String(dish.kcal) : "")
    setProt(dish ? String(dish.protein) : "")
    setKind("entry")
    setQty("1")
  }
  return (
    <div className="stack spacious">
      <div className="segments">
        {slots.map((n, i) => (
          <button key={n} onClick={() => setS(i)} className={s === i ? "selected" : ""}>
            {n}
          </button>
        ))}
      </div>
      {kind === "pick" ? (
        <>
          <button className="primary" onClick={() => select()}>
            <Plus />
            Enter a custom meal
          </button>
          {plan(p, date)[s] && (
            <button className="recommend line" onClick={() => select(plan(p, date)[s])}>
              <Salad />
              Planned · {plan(p, date)[s]!.name}
            </button>
          )}
          <Library p={p} choose={select} photo />
        </>
      ) : (
        <form
          className="stack spacious"
          onSubmit={(e) => {
            e.preventDefault()
            if (name.trim())
              onSave({
                id: item?.id ?? uid(),
                name: name.trim(),
                qty: +qty,
                food: f?.id ?? -1,
                kcal: +kcal,
                protein: +prot,
                slot: s,
              })
          }}
        >
          {f ? (
            <div className="line">
              <Photo id={f.id} />
              <div className="stack grow">
                <strong>{name}</strong>
                <small>{f.portion} per serving</small>
              </div>
              <button type="button" className="subtle" onClick={() => setKind("pick")}>
                Change
              </button>
            </div>
          ) : (
            <>
              <label>
                Meal name
                <input
                  value={name}
                  maxLength={80}
                  pattern=".*\S.*"
                  required
                  placeholder="e.g. Homemade uttapam"
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <button type="button" className="subtle" onClick={() => setKind("pick")}>
                Search dishes or use a photo
              </button>
            </>
          )}
          <div className="line between">
            <strong>Servings</strong>
            <div className="counter line">
              <button
                type="button"
                className="icon"
                aria-label="Fewer servings"
                onClick={() => setQty(String(Math.max(0.25, +qty - 0.25)))}
              >
                <Minus />
              </button>
              <input
                aria-label="Servings"
                type="number"
                step=".25"
                min=".25"
                max={20}
                required
                value={qty}
                onChange={(e) => setQty(e.target.value)}
              />
              <button
                type="button"
                className="icon"
                aria-label="More servings"
                onClick={() => setQty(String(Math.min(20, +qty + 0.25)))}
              >
                <Plus />
              </button>
            </div>
          </div>
          <div className="pair">
            <label>
              Kcal per serving
              <input
                type="number"
                min="0"
                max="10000"
                step="1"
                value={kcal}
                required
                onChange={(e) => setKcal(e.target.value)}
              />
            </label>
            <label>
              Protein per serving (g)
              <input
                type="number"
                min="0"
                max="500"
                step=".1"
                value={prot}
                required
                onChange={(e) => setProt(e.target.value)}
              />
            </label>
          </div>
          <small>Adjust these estimates to match your own recipe or food label.</small>
          <div className="summary">
            {fmt(Math.round(+kcal * +qty))} kcal · {fmt(+prot * +qty)} g protein
          </div>
          <button className="primary full" type="submit">
            <Check />
            {item ? "Save changes" : "Log meal"} ·{" "}
            {displayDate(date, { day: "numeric", month: "short" })}
          </button>
          {item && (
            <button
              className="danger text"
              type="button"
              onClick={() => (deleting ? remove() : setDeleting(true))}
            >
              <Trash2 />
              {deleting ? "Confirm removal" : "Remove meal"}
            </button>
          )}
        </form>
      )}
    </div>
  )
}

export function Breathing({ done }: { done: () => void }) {
  const [left, setLeft] = useState(60),
    [playing, setPlaying] = useState(false)
  useEffect(() => {
    if (!playing) return
    const end = Date.now() + left * 1000
    const tick = setInterval(() => {
      const v = Math.max(0, Math.ceil((end - Date.now()) / 1000))
      setLeft(v)
      if (!v) setPlaying(false)
    }, 200)
    return () => clearInterval(tick)
  }, [playing])
  const three = use3D()
  const flat = (
    <div
      className={"orb " + (playing ? "playing" : "")}
      style={{ animationDelay: ((left - 60) % 8) + "s" }}
    />
  )
  return (
    <div className="stack spacious centered">
      <div className={"orbWrap" + (three.enabled ? " has3d" : "")}>
        {three.enabled ? (
          <div className="orb3d" aria-hidden>
            <Scene fallback={flat}>
              <BreathOrb elapsed={60 - left} playing={playing} still={three.still} />
            </Scene>
          </div>
        ) : (
          flat
        )}
        <b>{left}s</b>
        <span>
          {!left
            ? "Well done"
            : !playing
              ? "Ready"
              : (60 - left) % 8 < 4
                ? "Breathe in"
                : "Breathe out"}
        </span>
      </div>
      <p>
        Take comfortable, gentle breaths. Follow your own pace and stop if you feel uncomfortable.
      </p>
      <div className="line center">
        <button
          className="icon"
          aria-label="Restart"
          onClick={() => {
            setPlaying(false)
            setLeft(60)
          }}
        >
          <RotateCcw />
        </button>
        {left ? (
          <button className="primary" onClick={() => setPlaying(!playing)}>
            {playing ? <Pause /> : <Play />}
            {playing ? "Pause" : left === 60 ? "Start" : "Resume"}
          </button>
        ) : (
          <button className="primary" onClick={done}>
            <Check />
            Mark complete
          </button>
        )}
      </div>
    </div>
  )
}
