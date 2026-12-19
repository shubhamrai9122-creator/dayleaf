"use client"
import { useState, type FormEvent } from "react"
import { AtSign, Eye, EyeOff, LockKeyhole, UserRound, LoaderCircle, Sparkles } from "lucide-react"
import { authenticate, startDemo } from "./journal"

export function DeleteAccount({ username, disabled }: { username: string; disabled: boolean }) {
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  if (!show)
    return (
      <button className="text danger full" disabled={disabled} onClick={() => setShow(true)}>
        Delete account
      </button>
    )
  return (
    <form
      className="stack spacious"
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        try {
          await authenticate("delete", {
            username,
            password: String(new FormData(e.currentTarget).get("confirm") || ""),
          })
        } catch (e) {
          setError(e instanceof Error ? e.message : "Unable to delete account.")
          setBusy(false)
        }
      }}
    >
      <p>
        Deleting your account permanently erases all its profiles, entries and chats. This can’t be
        undone.
      </p>
      <label>
        Confirm your passphrase
        <input type="password" required autoComplete="current-password" name="confirm" />
      </label>
      {error && (
        <small className="danger" role="alert">
          {error}
        </small>
      )}
      <div className="line between">
        <button className="secondary" type="button" disabled={busy} onClick={() => setShow(false)}>
          Cancel
        </button>
        <button className="text danger" disabled={disabled || busy}>
          Permanently delete
        </button>
      </div>
    </form>
  )
}

export default function Access() {
  const [signup, setSignup] = useState(false)
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  function switchForm(create: boolean) {
    setSignup(create)
    setVisible(false)
    setError("")
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fields = new FormData(e.currentTarget)
    const password = String(fields.get("password") || "")
    if (signup && password !== fields.get("confirm")) {
      setError("The two passphrases don’t match.")
      return
    }
    setBusy(true)
    setError("")
    try {
      await authenticate(signup ? "register" : "login", {
        username: String(fields.get("username") || "").trim(),
        password,
        firstName: String(fields.get("firstName") || "").trim(),
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.")
      setBusy(false)
    }
  }
  return (
    <main className="access">
      <section className="accessBox">
        <div className="accessArt">
          <div className="brand line">
            <img src="/favicon.svg" alt="" />
            Dayleaf
          </div>
          <div className="intro">
            <p className="slogan" aria-hidden="true">
              Make time
              <br />
              for yourself.
            </p>
            <p>Plan your meals, build daily habits and see how far you’ve come.</p>
          </div>
        </div>
        <div className="accessPanel">
          <div className="segments">
            <button
              type="button"
              aria-pressed={!signup}
              disabled={busy}
              onClick={() => switchForm(false)}
              className={!signup ? "selected" : ""}
            >
              Sign in
            </button>
            <button
              type="button"
              aria-pressed={signup}
              disabled={busy}
              onClick={() => switchForm(true)}
              className={signup ? "selected" : ""}
            >
              Create account
            </button>
          </div>
          <h1>{signup ? "Start your journal" : "Welcome back"}</h1>
          <p>
            {signup
              ? "Your new journal starts with a clean slate."
              : "Sign in to open your private journal."}
          </p>
          <form className="stack" onSubmit={submit} key={String(signup)}>
            {signup && (
              <label>
                First name
                <span className="accessField">
                  <UserRound />
                  <input
                    required
                    name="firstName"
                    autoComplete="given-name"
                    maxLength={24}
                    placeholder="What should we call you?"
                  />
                </span>
              </label>
            )}
            <label>
              Username
              <span className="accessField">
                <AtSign />
                <input
                  required
                  name="username"
                  autoComplete="username"
                  minLength={3}
                  maxLength={48}
                  autoCapitalize="none"
                  spellCheck={false}
                  pattern={"[A-Za-z0-9._\\-]{3,48}"}
                  placeholder={signup ? "Choose a username" : "Your username"}
                  title="Use 3 to 48 letters, numbers, dots, underscores or hyphens."
                />
              </span>
            </label>
            <label>
              Passphrase
              <span className="accessField">
                <LockKeyhole />
                <input
                  required
                  name="password"
                  type={visible ? "text" : "password"}
                  autoComplete={signup ? "new-password" : "current-password"}
                  minLength={15}
                  maxLength={200}
                  placeholder={signup ? "At least 15 characters" : "Your passphrase"}
                />
                <button
                  className="icon quiet"
                  type="button"
                  aria-label={visible ? "Hide passphrase" : "Show passphrase"}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff /> : <Eye />}
                </button>
              </span>
            </label>
            {signup && (
              <label>
                Confirm passphrase
                <span className="accessField">
                  <LockKeyhole />
                  <input
                    required
                    type={visible ? "text" : "password"}
                    name="confirm"
                    autoComplete="new-password"
                    minLength={15}
                    maxLength={200}
                    placeholder="Repeat your passphrase"
                  />
                  <button
                    className="icon quiet"
                    type="button"
                    aria-label={visible ? "Hide passphrase" : "Show passphrase"}
                    onClick={() => setVisible(!visible)}
                  >
                    {visible ? <EyeOff /> : <Eye />}
                  </button>
                </span>
              </label>
            )}
            {error && (
              <p className="danger" role="alert">
                {error}
              </p>
            )}
            <button type="submit" className="primary" disabled={busy}>
              {busy ? (
                <>
                  <LoaderCircle className="spinner" />
                  Please wait…
                </>
              ) : signup ? (
                "Create my account"
              ) : (
                "Sign in"
              )}
            </button>
            {signup ? (
              <small>
                Use a unique passphrase and save it somewhere safe. There’s no email recovery.
              </small>
            ) : (
              <div className="line center wrap">
                <small>First time here?</small>
                <button
                  type="button"
                  disabled={busy}
                  className="subtle"
                  onClick={() => switchForm(true)}
                >
                  Create an account
                </button>
              </div>
            )}
          </form>
          <div className="demoEntry">
            <span>or</span>
            <button type="button" className="secondary" disabled={busy} onClick={startDemo}>
              <Sparkles />
              Try the demo, no account needed
            </button>
            <small>The demo journal stays in this browser and is cleared when you leave.</small>
          </div>
        </div>
      </section>
      <footer className="accessFoot">
        <a href="https://github.com/shubhamrai9122-creator/dayleaf" target="_blank" rel="noreferrer">
          Source on GitHub
        </a>
        <span>·</span>
        <span>Passphrases are hashed; your journal is private. For general wellness, not medical advice.</span>
      </footer>
    </main>
  )
}
