import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto"

import { MongoClient, type Db, type ObjectId } from "mongodb"
import type { Account } from "../app/model.js"

type Member = {
  username: string
  salt: string
  passwordHash: string
  account: Account
  revision: number
  createdAt: Date
  updatedAt: Date
}
type Session = { _id: string; member: ObjectId; expiresAt: Date }
type Attempt = { _id: string; count: number; expiresAt: Date }
export const members = (db: Db) => db.collection<Member>("dayleaf_members")
const sessions = (db: Db) => db.collection<Session>("dayleaf_sessions")
const attempts = (db: Db) => db.collection<Attempt>("dayleaf_limits")

let connection: Promise<Db> | undefined
async function openDatabase() {
  const uri = process.env.MONGODB_URI
  if (!uri) throw new Error("Missing database configuration")
  const client = new MongoClient(uri, {
    maxPoolSize: 6,
    minPoolSize: 0,
    maxIdleTimeMS: 30000,
    serverSelectionTimeoutMS: 8000,
    connectTimeoutMS: 7000,
  })
  try {
    await client.connect()
    const name = new URL(
      uri.replace(/^mongodb(?:\+srv)?:\/\/[^/]+/, "https://cluster"),
    ).pathname.slice(1)
    const db = client.db(process.env.MONGODB_DB || (name ? decodeURIComponent(name) : "dayleaf"))
    await Promise.all([
      members(db).createIndex({ username: 1 }, { unique: true }),
      sessions(db).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      attempts(db).createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
    ])
    return db
  } catch (error) {
    await client.close().catch(() => {})
    throw error
  }
}
export function database() {
  return (connection ??= openDatabase().catch((e) => {
    connection = undefined
    throw e
  }))
}
const hash = (s: string) => createHash("sha256").update(s).digest("hex")
function passwordKey(pass: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) => {
    scrypt(pass, salt, 64, { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 }, (err, key) =>
      err ? reject(err) : resolve(key),
    )
  })
}
export async function credentials(pass: string) {
  const salt = randomBytes(32).toString("hex")
  return { salt, passwordHash: (await passwordKey(pass, salt)).toString("hex") }
}
export async function verify(pass: string, member: Pick<Member, "salt" | "passwordHash"> | null) {
  const key = await passwordKey(pass, member?.salt || randomBytes(32).toString("hex"))
  return !!member && timingSafeEqual(key, Buffer.from(member.passwordHash, "hex"))
}

const lifetime = 7 * 24 * 3600
const production = !!process.env.VERCEL || process.env.NODE_ENV === "production"
const name = production ? "__Host-dayleaf" : "dayleaf-dev"
export const cookie = (token: string) =>
  name +
  "=" +
  token +
  "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" +
  (token ? lifetime : 0) +
  (production ? "; Secure" : "")
function sessionId(r: Request) {
  const raw = (r.headers.get("cookie") || "")
    .split(";")
    .map((v) => v.trim())
    .find((v) => v.startsWith(name + "="))
    ?.slice(name.length + 1)
  return raw && /^[a-f0-9]{64}$/.test(raw) ? hash(raw) : null
}
export async function sessionUser(r: Request) {
  const id = sessionId(r)
  if (!id) return null
  const session = await sessions(await database()).findOne({
    _id: id,
    expiresAt: { $gt: new Date() },
  })
  return session?.member ?? null
}
export async function revokeAll(member: ObjectId) {
  await sessions(await database()).deleteMany({ member })
}
export async function revoke(r: Request) {
  const id = sessionId(r)
  if (id) await sessions(await database()).deleteOne({ _id: id })
}
export async function createSession(db: Db, member: ObjectId) {
  const token = randomBytes(32).toString("hex")
  await sessions(db).insertOne({
    _id: hash(token),
    member,
    expiresAt: new Date(Date.now() + lifetime * 1000),
  })
  return cookie(token)
}
export async function withinLimit(
  db: Db,
  kind: string,
  key: string,
  limit: number,
  seconds: number,
) {
  const interval = seconds * 1000
  const window = Math.floor(Date.now() / interval)
  const row = await attempts(db).findOneAndUpdate(
    { _id: hash(kind + ":" + key + ":" + window) },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((window + 1) * interval) } },
    { upsert: true, returnDocument: "after" },
  )
  return !!row && row.count <= limit
}
export function trusted(r: Request) {
  if (r.headers.get("content-type")?.split(";")[0] !== "application/json") return false
  if ((r.headers.get("sec-fetch-site") || "same-origin") !== "same-origin") return false
  const origin = r.headers.get("origin")
  if (!origin) return false
  try {
    const url = new URL(origin)
    return (
      (!production || url.protocol === "https:") &&
      url.host === (r.headers.get("host") || new URL(r.url).host)
    )
  } catch {
    return false
  }
}
export const out = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store", Vary: "Cookie", ...headers },
  })
export const problem = (error: string, code: number) => out({ error }, code)
export function unavailable(e: unknown) {
  // Error messages and stacks can contain connection details or personal data.
  console.error(
    "Dayleaf storage operation failed",
    e instanceof Error ? e.name : "UnknownError",
    typeof e === "object" && e && "code" in e && typeof e.code === "number" ? e.code : "",
  )
  return problem("Couldn’t reach your journal. Please retry in a moment.", 503)
}
