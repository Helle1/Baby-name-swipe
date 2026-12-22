import type pg from 'pg'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { callFunction, createDatabase, createUser } from './database'

let pool: pg.Pool
let alice: string
let bob: string
let search: string
let names: number[]

const call = (user: string, name: string, args = {}) => callFunction(pool, name, args, user)
const swipe = (nameId: number, liked: boolean | null, stars: number | null = null, changedAt = new Date()) => ({
  searchId: search, nameId, liked, stars, changedAt: changedAt.toISOString(),
})
const save = (user: string, ...swipes: object[]) => call(user, 'save_swipes', { p_swipes: swipes })
const matches = async (user: string) => (await call(user, 'sync_search', { p_search: search })).matches

async function join(user: string, inviter = alice, replacePartner = false) {
  const token = await call(inviter, 'create_invite', { p_replace_partner: replacePartner })
  await call(user, 'accept_invite', { p_token: token })
}

beforeAll(async () => {
  pool = await createDatabase('names_api_test')
  await pool.query(`select private.import_names('de', 'girl', '[
    {"name": "Anna", "count": 9, "variants": ["Ana"], "styles": ["german", "christian"], "texts": {"de": {"origin": "Hebräisch", "meaning": "Gnade"}}},
    {"name": "Lena", "count": 8}, {"name": "Mia", "count": 7}]', false)`)
  names = (await pool.query('select id from private.names order by count desc')).rows.map((row) => Number(row.id))
})
afterAll(() => pool.end())

beforeEach(async () => {
  alice = await createUser(pool)
  bob = await createUser(pool)
  await call(alice, 'create_couple', { p_label: 'Baby', p_gender: 'girl', p_name_locale: 'de' })
  search = (await call(alice, 'get_my_state')).searches[0].id
})

describe('couples', () => {
  it('lets exactly one partner join and uses each invite once', async () => {
    const token = await call(alice, 'create_invite')
    await call(bob, 'accept_invite', { p_token: token })
    expect((await call(alice, 'get_my_state')).partnerJoined).toBe(true)
    expect((await call(bob, 'get_my_state')).searches[0].id).toBe(search)
    await expect(call(await createUser(pool), 'accept_invite', { p_token: token })).rejects.toThrow('invite_invalid')
    await expect(call(alice, 'create_invite')).rejects.toThrow('partner_exists')
  })

  it('admits only one of two people who open the same invite at once', async () => {
    const token = await call(alice, 'create_invite')
    const carol = await createUser(pool)
    const results = await Promise.allSettled([bob, carol].map((user) => call(user, 'accept_invite', { p_token: token })))
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1)
  })

  it('invalidates the old invite when a new one is created', async () => {
    const oldToken = await call(alice, 'create_invite')
    await call(alice, 'create_invite')
    await expect(call(bob, 'accept_invite', { p_token: oldToken })).rejects.toThrow('invite_invalid')
  })

  it('keeps my likes but removes the partner when I invite someone else', async () => {
    await join(bob)
    await save(alice, swipe(names[0]!, true, 4))
    await save(bob, swipe(names[0]!, true))
    const carol = await createUser(pool)
    await join(carol, alice, true)

    expect(await call(bob, 'get_my_state')).toBeNull()
    const mine = await call(alice, 'sync_search', { p_search: search })
    expect(mine.swipes).toMatchObject([{ nameId: names[0], liked: true, stars: 4 }])
    expect(mine.matches).toEqual([])
    expect(await save(carol, swipe(names[0]!, true))).toBe(true)
  })

  it('also lets the invited partner replace the inviter', async () => {
    await join(bob)
    const carol = await createUser(pool)
    await join(carol, bob, true)
    expect(await call(alice, 'get_my_state')).toBeNull()
    expect((await call(carol, 'get_my_state')).partnerJoined).toBe(true)
  })

  it('asks before leaving an existing couple for an invite', async () => {
    await call(bob, 'create_couple', { p_label: 'X', p_gender: 'boy', p_name_locale: 'de' })
    const token = await call(alice, 'create_invite')
    await expect(call(bob, 'accept_invite', { p_token: token })).rejects.toThrow('already_member')
    await call(bob, 'accept_invite', { p_token: token, p_replace: true })
    expect((await call(bob, 'get_my_state')).searches[0].id).toBe(search)
    await expect(call(alice, 'accept_invite', { p_token: token })).rejects.toThrow('invite_invalid')
  })

  it('moves the account to a new phone with an access link', async () => {
    await save(alice, swipe(names[0]!, true, 3))
    const token = await call(alice, 'create_access_link')
    const newPhone = await createUser(pool)
    await call(newPhone, 'redeem_access_link', { p_token: token })
    expect((await call(newPhone, 'sync_search', { p_search: search })).swipes).toHaveLength(1)
    await call(alice, 'create_access_link')
    await expect(call(await createUser(pool), 'redeem_access_link', { p_token: token })).rejects.toThrow('access_link_invalid')
  })

  it('deletes everything when both leave', async () => {
    await join(bob)
    await call(alice, 'delete_my_data')
    await call(bob, 'delete_my_data')
    const rows = await pool.query('select 1 from private.searches where id = $1', [search])
    expect(rows.rowCount).toBe(0)
  })
})

describe('matches', () => {
  beforeEach(() => join(bob))

  it('appear for both only when both like a name, and never reveal stars', async () => {
    expect(await save(alice, swipe(names[0]!, true, 2))).toBe(false)
    expect(await matches(bob)).toEqual([])
    expect(await save(bob, swipe(names[0]!, true, 5))).toBe(true)
    for (const user of [alice, bob]) {
      const [match] = await matches(user)
      expect(Object.keys(match).sort()).toEqual(['bothTop', 'matchedAt', 'nameId'])
      expect(match.bothTop).toBe(false)
    }
    await save(alice, swipe(names[0]!, true, 5))
    expect((await matches(bob))[0].bothTop).toBe(true)
  })

  it('disappear when one side withdraws the like', async () => {
    await save(alice, swipe(names[0]!, true))
    await save(bob, swipe(names[0]!, true))
    expect(await save(bob, swipe(names[0]!, null))).toBe(true)
    expect(await matches(alice)).toEqual([])
  })

  it('are not lost when both like the same names at the same moment', async () => {
    for (let round = 0; round < 25; round++) {
      const all = names.map((id) => swipe(id, true))
      await Promise.all([save(alice, ...all), save(bob, ...[...all].reverse())])
      expect(await matches(alice)).toHaveLength(names.length)
      await save(alice, ...names.map((id) => swipe(id, null)))
      await save(bob, ...names.map((id) => swipe(id, null)))
    }
  })

  it('ignore an older offline change that arrives late', async () => {
    await save(alice, swipe(names[0]!, true, 5))
    await save(alice, swipe(names[0]!, false, null, new Date(Date.now() - 60_000)))
    expect((await call(alice, 'sync_search', { p_search: search })).swipes[0]).toMatchObject({ liked: true, stars: 5 })
  })

  it('announce each match once, to the partner only', async () => {
    for (const [user, host] of [[alice, 'a'], [bob, 'b']] as const) {
      await call(user, 'save_push_subscription', {
        p_endpoint: `https://fcm.googleapis.com/${host}/${search}`, p_p256dh: 'k', p_auth: 's', p_language: 'de',
      })
    }
    await save(alice, swipe(names[0]!, true))
    await save(bob, swipe(names[0]!, true))
    const claim = () => callFunction(pool, 'service_claim_push_messages', { p_user: bob }, '', 'service_role')
    expect(await claim()).toMatchObject([
      { endpoint: `https://fcm.googleapis.com/a/${search}`, names: ['Anna'], bothTop: false },
    ])
    expect(await claim()).toEqual([])
  })
})

describe('access control', () => {
  it('hides a couple from strangers', async () => {
    await call(bob, 'create_couple', { p_label: 'X', p_gender: 'boy', p_name_locale: 'de' })
    await expect(call(bob, 'sync_search', { p_search: search })).rejects.toThrow('search_not_found')
    expect(await save(bob, swipe(names[0]!, true))).toBe(false)
    const stored = await pool.query('select 1 from private.swipes where search_id = $1', [search])
    expect(stored.rowCount).toBe(0)
  })

  it('blocks tables, service functions and admin functions', async () => {
    const client = await pool.connect()
    await client.query('set role authenticated')
    await expect(client.query('select * from private.swipes')).rejects.toThrow('permission denied')
    await client.query('reset role')
    client.release()
    await expect(call(alice, 'service_claim_push_messages', { p_user: alice })).rejects.toThrow('permission denied')
    await expect(call(alice, 'admin_overview')).rejects.toThrow('not_an_admin')
    await expect(callFunction(pool, 'get_my_state', {}, '', 'anon')).rejects.toThrow('permission denied')
  })

  it('lets only couple members listen to their channel', async () => {
    const couple = (await call(alice, 'get_my_state')).coupleId
    await call(alice, 'create_search', { p_label: 'Zwei', p_gender: 'boy', p_name_locale: 'de' })
    const visible = async (user: string) => {
      const client = await pool.connect()
      await client.query('begin')
      await client.query(`set local role authenticated`)
      await client.query(`select set_config('request.jwt.claim.sub', $1, true), set_config('realtime.topic', $2, true)`, [user, `couple:${couple}`])
      const result = await client.query('select 1 from realtime.messages')
      await client.query('rollback')
      client.release()
      return result.rowCount! > 0
    }
    expect(await visible(alice)).toBe(true)
    expect(await visible(bob)).toBe(false)
  })

  it('rejects push endpoints outside the known push services', async () => {
    await expect(call(alice, 'save_push_subscription', {
      p_endpoint: 'https://internal.example/fcm.googleapis.com/', p_p256dh: 'k', p_auth: 's', p_language: 'de',
    })).rejects.toThrow('check constraint')
  })
})

describe('catalog', () => {
  it('returns names with variants, texts and styles', async () => {
    const catalog = await call(alice, 'get_catalog', { p_locale: 'de', p_gender: 'girl' })
    expect(catalog.names[0]).toEqual([names[0], 'Anna', 9, ['Ana'], { de: ['Hebräisch', 'Gnade'] }, ['german', 'christian']])
  })

  it('updates, adds and hides names on import without losing texts, styles or ids', async () => {
    const admin = await createUser(pool, 'admin@example.org')
    await pool.query('insert into private.admins values ($1)', [admin])
    const importBoys = (list: object[], replace: boolean) =>
      call(admin, 'admin_import_names', { p_locale: 'de', p_gender: 'boy', p_names: list, p_replace: replace })
    await importBoys([{ name: 'Paul', count: 3, styles: ['french'], texts: { de: { origin: 'Lateinisch', meaning: 'klein' } } }, { name: 'Jan' }], false)
    const before = await call(alice, 'get_catalog', { p_locale: 'de', p_gender: 'boy' })
    expect(await importBoys([{ name: 'Paul', count: 5 }], true)).toBe(1)
    const after = await call(alice, 'get_catalog', { p_locale: 'de', p_gender: 'boy' })
    expect(after.names).toEqual([[before.names[0][0], 'Paul', 5, [], { de: ['Lateinisch', 'klein'] }, ['french']]])
    expect(after.version).toBe(before.version + 1)
    expect((await call(admin, 'admin_overview')).catalogs[0]).toMatchObject({ gender: 'boy', names: 1, withMeaning: 1 })
  })
})
