import { and, eq } from "drizzle-orm"
import { getDb } from "../../../db"
import { journals } from "../../../db/schema"
import { getChatGPTUser } from "../../chatgpt-auth"
import { accountSchema } from "../../model"

export const dynamic = "force-dynamic"
const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } })

export async function GET() {
  const user = await getChatGPTUser()
  if (!user) return json({ error: "Sign in to access your journal." }, 401)
  const row = await getDb().select().from(journals).where(eq(journals.owner, user.userId)).get()
  const first = user.fullName?.trim().split(/\s+/)[0] || ""
  return json({
    firstName: /^(test|demo|mock|local|site|preview|codex|dev|chatgpt|user)$/i.test(first)
      ? ""
      : first.slice(0, 24),
    revision: row?.revision ?? 0,
    account: row ? JSON.parse(row.data) : null,
  })
}

export async function PUT(request: Request) {
  const user = await getChatGPTUser()
  if (!user) return json({ error: "Please sign in again." }, 401)
  if (
    request.headers.get("sec-fetch-site") === "cross-site" ||
    request.headers.get("content-type") !== "application/json"
  )
    return json({ error: "Invalid request." }, 403)
  const str = await request.text()
  if (new TextEncoder().encode(str).length > 1500000)
    return json({ error: "Journal full. Export data before clearing old entries." }, 413)
  const { account, revision } = JSON.parse(str)
  const valid = accountSchema.safeParse(account)
  if (!valid.success || !Number.isSafeInteger(revision) || revision < 0)
    return json({ error: "Check your journal values." }, 400)
  const db = getDb()
  const owner = user.userId
  const values = { data: JSON.stringify(valid.data), revision: revision + 1 }
  const updated =
    revision === 0
      ? await db
          .insert(journals)
          .values({ owner, ...values })
          .onConflictDoNothing()
          .returning({ revision: journals.revision })
          .get()
      : await db
          .update(journals)
          .set(values)
          .where(and(eq(journals.owner, owner), eq(journals.revision, revision)))
          .returning({ revision: journals.revision })
          .get()
  return updated
    ? json(updated)
    : json({ error: "Another tab saved changes. Reload to use them." }, 409)
}
