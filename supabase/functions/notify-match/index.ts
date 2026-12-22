/**
 * GET returns the public VAPID key that browsers need to subscribe.
 * POST tells the caller's partner about matches not announced yet.
 * Both need a signed-in (anonymous) user, checked below.
 */
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3.6.7'

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
}
/** Contact for push services, required by the VAPID standard. */
const VAPID_SUBJECT = 'https://helle1.github.io/Baby-name-swipe/'
const TTL_SECONDS = 24 * 60 * 60

interface PushTarget {
  endpoint: string
  p256dh: string
  auth: string
  language: string
  names: string[]
  bothTop: boolean
}

const TEXTS = {
  de: {
    match: 'Ihr seid euch einig',
    favourite: 'Euer gemeinsamer Favorit',
    more: (first: string, others: number) => `${first} und ${others} weitere`,
  },
  en: {
    match: 'You agree',
    favourite: 'Your shared favourite',
    more: (first: string, others: number) => `${first} and ${others} more`,
  },
}

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
})

async function callDatabase<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args)
  if (error) throw error
  return data as T
}

/** Created on first use, then always read from the database. */
const loadVapidKeys = () =>
  callDatabase<{ publicKey: string; privateKey: string }>('service_vapid_keys', { p_new_keys: webpush.generateVAPIDKeys() })

function buildMessage({ language, names, bothTop }: PushTarget) {
  const texts = language === 'en' ? TEXTS.en : TEXTS.de
  return {
    title: bothTop ? texts.favourite : texts.match,
    body: names.length === 1 ? names[0] : texts.more(names[0], names.length - 1),
  }
}

async function send(target: PushTarget, vapidDetails: webpush.VapidDetails): Promise<void> {
  const subscription = { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } }
  const request = webpush.generateRequestDetails(subscription, JSON.stringify(buildMessage(target)), {
    vapidDetails, TTL: TTL_SECONDS,
  })
  const response = await fetch(request.endpoint, { method: 'POST', headers: request.headers, body: request.body })
  if (response.status === 404 || response.status === 410) {
    await callDatabase('service_drop_push_subscription', { p_endpoint: target.endpoint })
  } else if (!response.ok) {
    console.error('push service answered', response.status)
  }
}

const respond = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS_HEADERS })

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS })
  const token = request.headers.get('Authorization')?.replace('Bearer ', '') ?? ''
  const { data } = await supabase.auth.getUser(token)
  if (!data.user) return respond({ error: 'unauthorized' }, 401)

  const keys = await loadVapidKeys()
  if (request.method === 'GET') return respond({ publicKey: keys.publicKey })

  const targets = await callDatabase<PushTarget[]>('service_claim_push_messages', { p_user: data.user.id })
  await Promise.allSettled(targets.map((target) => send(target, { subject: VAPID_SUBJECT, ...keys })))
  return respond({ sent: targets.length })
})
