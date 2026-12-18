import { z } from "zod"
import { MongoServerError } from "mongodb"
import { accountSchema, newProfile } from "../app/model.js"
import {
  database,
  members,
  credentials,
  verify,
  sessionUser,
  createSession,
  revoke,
  revokeAll,
  cookie,
  withinLimit,
  trusted,
  out,
  problem,
  unavailable,
} from "../server/mongo.js"

const authInput = z.object({
  action: z.enum(["register", "login"]),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9._-]{3,48}$/),
  password: z.string().min(15).max(200),
  firstName: z.string().trim().max(24).optional(),
})
const expired = () => problem("Please sign in again.", 401)

export async function GET(request: Request) {
  try {
    const id = await sessionUser(request)
    if (!id) return expired()
    const row = await members(await database()).findOne(
      { _id: id },
      { projection: { account: 1, revision: 1, username: 1 } },
    )
    if (!row) return expired()
    return out({
      account: row.account,
      revision: row.revision,
      journalId: id.toHexString(),
      username: row.username,
    })
  } catch (e) {
    return unavailable(e)
  }
}

export async function POST(request: Request) {
  if (!trusted(request)) return problem("Please open Dayleaf in your browser.", 403)
  try {
    const raw = await request.text()
    if (raw.length > 4096) return problem("Input too long.", 413)
    const body = JSON.parse(raw)
    if (body?.action === "logout") {
      await revoke(request)
      return out({ ok: true }, 200, { "Set-Cookie": cookie("") })
    }
    if (body?.action === "delete") {
      const member = await sessionUser(request)
      if (!member) return expired()
      if (typeof body.password !== "string" || body.password.length > 200)
        return problem("Enter your passphrase.", 400)
      const db = await database()
      if (!(await withinLimit(db, "delete", member.toHexString(), 5, 300)))
        return problem("Please try again in five minutes.", 429)
      const row = await members(db).findOne(
        { _id: member },
        { projection: { salt: 1, passwordHash: 1, username: 1 } },
      )
      if (!row || body.username !== row.username || !(await verify(body.password, row)))
        return problem("Please check your passphrase.", 401)
      await members(db).deleteOne({ _id: member, username: row.username })
      await revokeAll(member)
      return out({ ok: true }, 200, { "Set-Cookie": cookie("") })
    }
    const parsed = authInput.safeParse(body)
    if (!parsed.success)
      return problem("Use a valid username and a passphrase of 15 to 200 characters.", 400)
    const { action, username, password, firstName } = parsed.data
    if (action === "register" && (!firstName || password.trim().length < 15))
      return problem("Add your name and a longer passphrase.", 400)
    const db = await database()
    const ip =
      request.headers.get("x-vercel-forwarded-for")?.split(",")[0] ||
      request.headers.get("x-real-ip") ||
      "local"
    if (
      !(await withinLimit(db, "login", ip, 25, 300)) ||
      !(await withinLimit(db, "attempt", username + ":" + ip, 8, 300))
    )
      return problem("Too many attempts. Try again in five minutes.", 429)
    const store = members(db)
    let id
    if (action === "register") {
      if (!(await withinLimit(db, "registration", ip, 6, 3600)))
        return problem("Please try creating an account later.", 429)
      const profile = newProfile(firstName)
      const now = new Date()
      const row = await store.insertOne({
        username,
        ...(await credentials(password)),
        account: { profiles: [profile], selected: profile.id },
        revision: 0,
        createdAt: now,
        updatedAt: now,
      })
      id = row.insertedId
    } else {
      const row = await store.findOne({ username }, { projection: { salt: 1, passwordHash: 1 } })
      const valid = await verify(password, row)
      if (!row || !valid) return problem("Incorrect username or passphrase.", 401)
      id = row._id
    }
    await revoke(request)
    return out({ ok: true }, 200, { "Set-Cookie": await createSession(db, id) })
  } catch (e) {
    if (e instanceof SyntaxError) return problem("Invalid request.", 400)
    if (e instanceof MongoServerError && e.code === 11000)
      return problem("That username is taken. Sign in or try another.", 409)
    return unavailable(e)
  }
}

export async function PUT(request: Request) {
  if (!trusted(request)) return problem("Invalid request.", 403)
  try {
    const id = await sessionUser(request)
    if (!id) return expired()
    const size = Number(request.headers.get("content-length") || 0)
    if (size > 1500000) return problem("Journal full. Export a copy before clearing entries.", 413)
    const raw = await request.text()
    if (Buffer.byteLength(raw) > 1500000)
      return problem("Journal full. Export a copy before clearing entries.", 413)
    const body = JSON.parse(raw)
    // Never select an account by client ID. This guard catches a different login in another tab.
    if (body?.journalId !== id.toHexString())
      return problem("Your signed-in account changed. Reload this page.", 409)
    const account = accountSchema.safeParse(body.account)
    const revision = body.revision
    if (
      !account.success ||
      !Number.isSafeInteger(revision) ||
      revision < 0 ||
      !account.data.profiles.some((p) => p.id === account.data.selected)
    )
      return problem("Check your journal values.", 400)
    const result = await members(await database()).updateOne(
      { _id: id, revision },
      { $set: { account: account.data, updatedAt: new Date() }, $inc: { revision: 1 } },
    )
    if (!result.matchedCount)
      return problem("Another tab saved a newer version. Reload to continue.", 409)
    return out({ revision: revision + 1 })
  } catch (e) {
    if (e instanceof SyntaxError) return problem("Invalid journal.", 400)
    return unavailable(e)
  }
}
