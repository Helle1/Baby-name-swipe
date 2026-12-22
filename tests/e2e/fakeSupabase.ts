import { createServer, type IncomingMessage, type Server } from 'node:http'
import { readFile } from 'node:fs/promises'
import { extname, join, normalize } from 'node:path'
import pg from 'pg'
import { WebSocketServer, type WebSocket } from 'ws'
import { callFunction, createUser, databaseUrl } from '../db/database'

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
}

export interface FakeSupabase {
  /** Counts calls to the push function. */
  pushCalls: number
  setOnline(online: boolean): void
  close(): Promise<void>
}

/**
 * Serves the built app plus the small part of the Supabase HTTP and realtime
 * API it uses, backed by a real PostgreSQL database with our migrations.
 */
export async function startFakeSupabase(pool: pg.Pool, database: string, port: number, root: string): Promise<FakeSupabase> {
  let online = true
  const fake = { pushCalls: 0 }

  const createSession = (userId: string, isAnonymous: boolean) => {
    const expiresAt = Math.floor(Date.now() / 1000) + 3600
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
    return {
      access_token: `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: userId, exp: expiresAt, role: 'authenticated' })}.c2ln`,
      token_type: 'bearer', expires_in: 3600, expires_at: expiresAt, refresh_token: userId,
      user: { id: userId, aud: 'authenticated', role: 'authenticated', is_anonymous: isAnonymous, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
    }
  }
  const userOf = (request: IncomingMessage) => {
    const payload = request.headers.authorization?.split('.')[1]
    return payload ? (JSON.parse(Buffer.from(payload, 'base64url').toString()).sub as string) : ''
  }

  async function handleApi(request: IncomingMessage, url: URL): Promise<{ status: number; body?: unknown }> {
    const chunks: Buffer[] = []
    for await (const chunk of request) chunks.push(chunk as Buffer)
    const body = chunks.length ? JSON.parse(Buffer.concat(chunks).toString() || '{}') : {}

    if (url.pathname === '/auth/v1/signup') return { status: 200, body: createSession(await createUser(pool), true) }
    if (url.pathname === '/auth/v1/logout') return { status: 204 }
    if (url.pathname === '/auth/v1/token') {
      const found = await pool.query('select id from auth.users where email = $1', [body.email])
      if (body.password !== 'secret' || !found.rowCount) return { status: 400, body: { code: 'invalid_credentials', message: 'Invalid login credentials' } }
      return { status: 200, body: createSession(found.rows[0].id, false) }
    }
    if (url.pathname === '/functions/v1/notify-match') {
      fake.pushCalls++
      return { status: 200, body: { sent: 0 } }
    }
    const name = /^\/rest\/v1\/rpc\/(\w+)$/.exec(url.pathname)?.[1]
    if (!name) return { status: 404, body: {} }
    try {
      return { status: 200, body: await callFunction(pool, name, body, userOf(request)) }
    } catch (error) {
      return { status: 400, body: { message: (error as Error).message, code: 'P0001' } }
    }
  }

  const server: Server = createServer(async (request, response) => {
    const url = new URL(request.url!, `http://localhost:${port}`)
    if (/^\/(auth|rest|functions)\//.test(url.pathname)) {
      if (!online) return void request.socket.destroy()
      const { status, body } = await handleApi(request, url)
      response.writeHead(status, { 'content-type': 'application/json' })
      return void response.end(body === undefined ? '' : JSON.stringify(body))
    }
    const path = normalize(decodeURIComponent(url.pathname)) + (url.pathname.endsWith('/') ? 'index.html' : '')
    try {
      const file = await readFile(join(root, path))
      response.writeHead(200, { 'content-type': MIME_TYPES[extname(path)] ?? 'application/octet-stream' }).end(file)
    } catch {
      response.writeHead(404).end()
    }
  })

  const subscriptions = new Map<string, Set<{ socket: WebSocket; joinRef: string }>>()
  const sockets = new WebSocketServer({ server, path: '/realtime/v1/websocket' })
  sockets.on('connection', (socket) => {
    socket.on('message', (raw) => {
      const [joinRef, ref, topic, event] = JSON.parse(raw.toString()) as [string, string, string, string]
      if (event === 'phx_join') {
        const members = subscriptions.get(topic) ?? new Set()
        members.add({ socket, joinRef })
        subscriptions.set(topic, members)
      }
      socket.send(JSON.stringify([joinRef, ref, topic, 'phx_reply', { status: 'ok', response: { postgres_changes: [] } }]))
    })
  })
  const listener = new pg.Client({ connectionString: databaseUrl(database) })
  await listener.connect()
  await listener.query('listen realtime')
  listener.on('notification', ({ payload }) => {
    const { topic, event } = JSON.parse(payload!)
    for (const { socket, joinRef } of subscriptions.get(`realtime:${topic}`) ?? []) {
      socket.send(JSON.stringify([joinRef, null, `realtime:${topic}`, 'broadcast', { type: 'broadcast', event, payload: {} }]))
    }
  })

  await new Promise<void>((resolve) => server.listen(port, resolve))
  return Object.assign(fake, {
    setOnline: (value: boolean) => { online = value },
    async close() {
      await listener.end()
      sockets.clients.forEach((socket) => socket.terminate())
      server.closeAllConnections()
      await new Promise((resolve) => server.close(resolve))
    },
  })
}
