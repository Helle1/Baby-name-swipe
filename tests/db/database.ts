import { randomUUID } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import pg from 'pg'

const root = join(import.meta.dirname, '../..')
const adminUrl = process.env.TEST_DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/postgres'

export function databaseUrl(name: string): string {
  const url = new URL(adminUrl)
  url.pathname = `/${name}`
  return url.toString()
}

async function runOnServer(sql: string): Promise<void> {
  const client = new pg.Client({ connectionString: adminUrl })
  await client.connect()
  await client.query(sql)
  await client.end()
}

/** Creates an empty database with the Supabase stub and all migrations. */
export async function createDatabase(name: string): Promise<pg.Pool> {
  await runOnServer(`drop database if exists ${name} with (force)`)
  await runOnServer(`create database ${name}`)
  const pool = new pg.Pool({ connectionString: databaseUrl(name) })
  const migrations = join(root, 'supabase/migrations')
  await pool.query(readFileSync(join(root, 'tests/db/supabase_stub.sql'), 'utf8'))
  for (const file of readdirSync(migrations).sort()) {
    await pool.query(readFileSync(join(migrations, file), 'utf8'))
  }
  return pool
}

export type Role = 'authenticated' | 'service_role' | 'anon'

/** Calls an API function the way PostgREST does: named arguments, role and user. */
export async function callFunction(
  pool: pg.Pool,
  name: string,
  args: Record<string, unknown> = {},
  userId = '',
  role: Role = 'authenticated',
): Promise<any> {
  if (!/^[a-z_]+$/.test(name) || Object.keys(args).some((key) => !/^[a-z0-9_]+$/.test(key))) {
    throw new Error('invalid function call')
  }
  const client = await pool.connect()
  try {
    await client.query('begin')
    await client.query(`set local role ${role}`)
    await client.query("select set_config('request.jwt.claim.sub', $1, true)", [userId])
    const parameters = Object.keys(args).map((key, i) => `${key} => $${i + 1}`)
    const values = Object.values(args).map((v) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : v))
    const result = await client.query(`select public.${name}(${parameters.join(', ')}) as result`, values)
    await client.query('commit')
    return result.rows[0].result
  } catch (error) {
    await client.query('rollback')
    throw error
  } finally {
    client.release()
  }
}

export async function createUser(pool: pg.Pool, email: string | null = null): Promise<string> {
  const id = randomUUID()
  await pool.query('insert into auth.users (id, email, is_anonymous) values ($1, $2, $3)', [id, email, email === null])
  return id
}
