import type { Account } from "./model"

export const webAccounts = import.meta.env.VITE_DAYLEAF_ACCOUNTS === "1"
export type Loaded = {
  revision: number
  account: Account | null
  firstName?: string
  journalId?: string
  username?: string
}
export class SignInRequired extends Error {}

// Guest demo: the whole app without an account. The journal lives only in this
// browser (localStorage) and never touches the database.
const DEMO_FLAG = "dayleaf-demo"
const DEMO_JOURNAL = "dayleaf-demo-journal"
const store = (kind: "local" | "session") => {
  try {
    return kind === "local" ? window.localStorage : window.sessionStorage
  } catch {
    return null
  }
}
export const isDemo = () => webAccounts && store("session")?.getItem(DEMO_FLAG) === "1"
export function startDemo() {
  store("session")?.setItem(DEMO_FLAG, "1")
  window.location.replace("/")
}
function leaveDemo() {
  store("session")?.removeItem(DEMO_FLAG)
  store("local")?.removeItem(DEMO_JOURNAL)
  window.location.replace("/")
}

export async function loadJournal(signal: AbortSignal): Promise<Loaded> {
  if (isDemo()) {
    let account: Account | null = null
    try {
      account = JSON.parse(store("local")?.getItem(DEMO_JOURNAL) || "null") as Account | null
    } catch {}
    return { revision: 0, account, firstName: "Guest", username: "" }
  }
  const response = await fetch("/api/journal", { cache: "no-store", signal })
  if (response.status === 401 && webAccounts) throw new SignInRequired()
  if (!response.ok) throw new Error("Couldn’t open your journal. Please retry in a moment.")
  return (await response.json()) as Loaded
}
export async function saveJournal(
  account: Account,
  revision: number,
  journalId?: string,
): Promise<number> {
  if (isDemo()) {
    store("local")?.setItem(DEMO_JOURNAL, JSON.stringify(account))
    return revision + 1
  }
  const response = await fetch("/api/journal", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ account, revision, journalId }),
  })
  const ret = (await response.json()) as { revision: number; error?: string }
  if (!response.ok) throw new Error(ret.error || "Couldn’t save. Check your connection and retry.")
  return ret.revision
}
export async function authenticate(
  action: "register" | "login" | "logout" | "delete",
  details: Record<string, string> = {},
) {
  if (isDemo() && (action === "logout" || action === "delete")) return leaveDemo()
  const response = await fetch("/api/journal", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action, ...details }),
  })
  const data = (await response.json().catch(() => null)) as { ok?: boolean; error?: string } | null
  if (!response.ok || !data?.ok)
    throw new Error(data?.error || "Dayleaf couldn’t connect. Try again.")
  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel("dayleaf-access")
    channel.postMessage("session-changed")
    channel.close()
  }
  window.location.replace("/")
}
