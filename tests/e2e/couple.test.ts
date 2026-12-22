import { execFileSync } from 'node:child_process'
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs'
import type pg from 'pg'
import { chromium, devices, type Browser, type BrowserContext, type BrowserContextOptions, type Page } from 'playwright-core'
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest'
import { parseNameFile } from '../../src/domain/nameFile'
import { createDatabase, createUser } from '../db/database'
import { startFakeSupabase, type FakeSupabase } from './fakeSupabase'

const PORT = 54399
const APP = `http://localhost:${PORT}/`
const DATABASE = 'names_e2e_test'
/** Set to a folder to keep pictures of the main screens. */
const SCREENSHOTS = process.env.SCREENSHOT_DIR

let pool: pg.Pool
let server: FakeSupabase
let browser: Browser
let alice: Page
let bob: Page
const contexts: BrowserContext[] = []

async function openPhone(options: BrowserContextOptions = {}): Promise<Page> {
  const context = await browser.newContext({
    ...options,
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'de-AT', hasTouch: true, isMobile: true,
  })
  contexts.push(context)
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  const page = await context.newPage()
  page.setDefaultTimeout(5_000)
  // Headless Chromium has a share sheet API that never answers.
  await page.addInitScript(() => Object.defineProperty(navigator, 'share', { value: undefined }))
  page.on('pageerror', (error) => { throw error })
  return page
}
async function screenshot(page: Page, name: string) {
  if (!SCREENSHOTS) return
  mkdirSync(SCREENSHOTS, { recursive: true })
  await page.screenshot({ path: `${SCREENSHOTS}/${name}.png`, animations: 'disabled' })
}
const frontName = (page: Page) => page.locator('.front h2').innerText()
const goTo = (page: Page, name: string) => page.locator('nav').getByText(name).click()

/** Taps a button and waits until the next card is in front. */
async function decide(page: Page, button: 'Gefällt mir' | 'Gefällt mir nicht'): Promise<string> {
  const name = await frontName(page)
  await page.getByRole('button', { name: button, exact: true }).click()
  await page.waitForFunction((old) => document.querySelector('.front h2')?.textContent !== old, name)
  return name
}
async function startSearch(page: Page) {
  await page.goto(APP)
  await page.getByRole('radio', { name: 'Mädchen' }).check()
  await page.getByLabel('Wie soll die Suche heißen?').fill('Krümel')
  await screenshot(page, '1-start')
  await page.getByRole('button', { name: 'Los geht’s' }).click()
  await page.locator('.front').waitFor()
}
async function createInvite(page: Page): Promise<string> {
  await goTo(page, 'Mehr')
  await page.getByRole('button', { name: 'Partner einladen' }).click()
  return page.getByLabel('Dein Einladungslink').inputValue()
}

beforeAll(async () => {
  const env = { ...process.env, NODE_ENV: 'production', APP_URL: APP, VITE_SUPABASE_URL: APP.slice(0, -1), VITE_SUPABASE_KEY: 'test-key' }
  execFileSync('npx', ['vite', 'build', '--logLevel', 'error'], { env, stdio: 'inherit' })
  execFileSync('node', ['scripts/build-share-pages.ts'], { env, stdio: 'inherit' })
  pool = await createDatabase(DATABASE)
  const { records } = parseNameFile(readFileSync('data/names/de-girl.csv', 'utf8'))
  await pool.query(`select private.import_names('de', 'girl', $1, false)`, [JSON.stringify(records)])
  server = await startFakeSupabase(pool, DATABASE, PORT, 'dist')
  browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' })
})
afterAll(async () => {
  await browser?.close()
  await server?.close()
  await pool?.end()
})
beforeEach(async () => {
  server.setOnline(true)
  await Promise.all(contexts.splice(0).map((context) => context.close()))
  alice = await openPhone()
  bob = await openPhone()
})

it('lets a couple swipe together, match live and agree on a favourite', async () => {
  await startSearch(alice)
  await screenshot(alice, '2-swipe')
  await bob.goto(await createInvite(alice))
  await screenshot(alice, '3-invite')
  await bob.getByRole('button', { name: 'Mitmachen' }).click()
  await alice.getByText('Ihr sucht zu zweit.').waitFor()

  // Both see the same random order, so the first name can match right away.
  await goTo(alice, 'Entdecken')
  const name = await frontName(alice)
  expect(await frontName(bob)).toBe(name)
  await decide(alice, 'Gefällt mir')
  await decide(bob, 'Gefällt mir')
  for (const page of [alice, bob]) {
    const dialog = page.getByRole('dialog', { name: 'Ihr seid euch einig' })
    await dialog.getByText(name, { exact: true }).waitFor()
    if (page === alice) await screenshot(page, '4-match')
    await dialog.getByRole('button', { name: 'Weiter' }).click()
  }
  expect(server.pushCalls).toBeGreaterThan(0)

  await decide(bob, 'Gefällt mir')
  for (const page of [alice, bob]) {
    await goTo(page, 'Bewerten')
    await page.getByText(name, { exact: true }).waitFor()
    if (page === bob) while ((await bob.locator('.frame h2').innerText()) !== name) await bob.getByRole('button', { name: 'Weiter' }).click()
    if (page === alice) await screenshot(page, '5-rate')
    await page.getByRole('button', { name: '5 Sterne' }).click()
  }
  for (const page of [alice, bob]) {
    const dialog = page.getByRole('dialog', { name: 'Euer gemeinsamer Favorit' })
    await dialog.getByRole('link', { name: 'Ergebnisse' }).click()
    await page.locator('.favourites').getByText(name, { exact: true }).waitFor()
  }
  await screenshot(bob, '6-results')
  // Bob's extra like stays private.
  expect(await alice.locator('main').innerText()).not.toContain('Dein Partner erfährt')
})

it('swipes by dragging, undoes, and keeps offline swipes until the network returns', async () => {
  await startSearch(alice)
  const first = await frontName(alice)
  const box = (await alice.locator('.front').boundingBox())!
  await alice.mouse.move(box.x + 180, box.y + 200)
  await alice.mouse.down()
  await alice.mouse.move(box.x + 320, box.y + 205, { steps: 5 })
  await alice.mouse.up()
  await alice.waitForFunction((old) => document.querySelector('.front h2')?.textContent !== old, first)
  await alice.getByRole('button', { name: 'Rückgängig' }).click()
  await alice.waitForFunction((old) => document.querySelector('.front h2')?.textContent === old, first)

  server.setOnline(false)
  const offline = [await decide(alice, 'Gefällt mir'), await decide(alice, 'Gefällt mir')]
  await alice.reload()
  await alice.locator('.front').waitFor()
  expect(offline).not.toContain(await frontName(alice))

  server.setOnline(true)
  await alice.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect.poll(async () => {
    const saved = await pool.query(
      'select n.name from private.swipes s join private.names n on n.id = s.name_id where s.liked and n.name = any($1)', [offline])
    return saved.rowCount
  }).toBe(2)
})

it('filters names without touching likes, stars and matches', async () => {
  await startSearch(alice)
  await bob.goto(await createInvite(alice))
  await bob.getByRole('button', { name: 'Mitmachen' }).click()
  await alice.getByText('Ihr sucht zu zweit.').waitFor()
  await goTo(alice, 'Entdecken')
  const matched = await decide(alice, 'Gefällt mir')
  await decide(bob, 'Gefällt mir')
  await alice.getByRole('dialog').getByRole('button', { name: 'Weiter' }).click()
  await goTo(alice, 'Bewerten')
  await alice.getByRole('button', { name: '4 Sterne' }).click()
  await goTo(alice, 'Entdecken')
  const skipped = await decide(alice, 'Gefällt mir nicht')
  // Swipes are sent in the background.
  await expect.poll(async () => (await pool.query(
    `select 1 from private.swipes s join private.names n on n.id = s.name_id
     where (n.name = $1 and s.stars = 4) or (n.name = $2 and not s.liked)`, [matched, skipped])).rowCount).toBe(2)
  const before = await pool.query('select * from private.swipes order by name_id, member_id')

  const excluded = await frontName(alice)
  await alice.getByRole('button', { name: 'Filter', exact: true }).click()
  const dialog = alice.getByRole('dialog', { name: 'Namen filtern' })
  await dialog.getByText('2 davon schon gesehen').waitFor()
  await dialog.getByLabel('Doppelnamen ausblenden').check()
  await dialog.getByRole('radio', { name: 'Ab 100' }).check()
  await screenshot(alice, '9-filter')
  await dialog.getByText('Anfangsbuchstaben').click()
  await dialog.getByRole('checkbox', { name: matched[0]!, exact: true }).check()
  await dialog.getByRole('checkbox', { name: skipped[0]!, exact: true }).check()
  await dialog.getByRole('checkbox', { name: excluded[0]!, exact: true }).check()
  await dialog.getByLabel('Bestimmte Namen ausschließen').fill('Emma, Max')
  await dialog.getByRole('button', { name: 'Ausschließen', exact: true }).click()
  await dialog.getByRole('button', { name: 'Emma wieder zulassen' }).waitFor()
  await screenshot(alice, '10-filter-letters')
  await dialog.getByRole('button', { name: /Namen anzeigen/ }).click()

  await alice.getByRole('button', { name: 'Filter (4)' }).waitFor()
  await screenshot(alice, '11-filtered')
  expect([matched[0], skipped[0], excluded[0]]).not.toContain((await frontName(alice))[0])
  await alice.reload()
  await alice.getByRole('button', { name: 'Filter (4)' }).waitFor()
  await goTo(alice, 'Ergebnisse')
  await alice.getByText(matched, { exact: true }).waitFor()
  expect((await pool.query('select * from private.swipes order by name_id, member_id')).rows).toEqual(before.rows)

  // Turning the filter off brings the hidden name back in its old place.
  await goTo(alice, 'Entdecken')
  await alice.getByRole('button', { name: 'Filter (4)' }).click()
  await dialog.getByRole('button', { name: 'Zurücksetzen' }).click()
  await dialog.getByRole('button', { name: /Namen anzeigen/ }).click()
  await alice.getByRole('button', { name: 'Filter', exact: true }).waitFor()
  expect(await frontName(alice)).toBe(excluded)
  // Bob is not affected by Alice's filter.
  await bob.getByRole('button', { name: 'Filter', exact: true }).waitFor({ state: 'attached' })

  // A filter that leaves nothing offers a way out.
  await alice.getByRole('button', { name: 'Filter', exact: true }).click()
  await dialog.getByText('Anfangsbuchstaben').click()
  await dialog.getByRole('radio', { name: 'Nur diese' }).check()
  await dialog.getByRole('checkbox', { name: 'X', exact: true }).check()
  await dialog.getByRole('radio', { name: 'Ab 100' }).check()
  await dialog.getByRole('checkbox', { name: 'Bis 4' }).check()
  await dialog.getByRole('button', { name: /^0 neue Namen anzeigen/ }).click()
  await alice.getByText('Keine weiteren Namen mit diesem Filter').waitFor()
  await alice.getByText('Kein Name passt zu diesem Filter.').waitFor()
  await alice.getByRole('button', { name: 'Zurücksetzen' }).click()
  await alice.locator('.front').waitFor()

  // Names that were already swiped do not count as new.
  await alice.getByRole('button', { name: 'Filter', exact: true }).click()
  await dialog.getByText('Anfangsbuchstaben').click()
  await dialog.getByRole('radio', { name: 'Nur diese' }).check()
  await dialog.getByRole('checkbox', { name: 'X', exact: true }).check()
  await dialog.getByRole('checkbox', { name: 'Bis 4' }).check()
  await dialog.getByRole('radio', { name: 'Ab 10', exact: true }).check()
  await dialog.getByRole('button', { name: /^2 neue Namen/ }).click()
  await decide(alice, 'Gefällt mir nicht')
  await alice.getByRole('button', { name: 'Gefällt mir nicht', exact: true }).click()
  await alice.getByText('Du hast alle 2 passenden Namen schon gesehen.').waitFor()
  await alice.getByRole('button', { name: 'Filter ändern' }).click()
  await dialog.getByRole('button', { name: /^0 neue Namen/ }).waitFor()
  await screenshot(alice, '12-all-seen')
})

it('finds a name by typing and likes it', async () => {
  await startSearch(alice)
  const inFront = await frontName(alice)
  await alice.getByRole('button', { name: 'Name suchen' }).click()
  const dialog = alice.getByRole('dialog', { name: 'Name suchen' })
  await dialog.getByLabel('Welcher Name fällt dir ein?').fill('Kathrin')
  const heart = dialog.getByRole('button', { name: 'Kathrin gefällt mir', exact: true })
  await heart.click()
  await dialog.locator('[aria-pressed=true]').waitFor()
  await screenshot(alice, '13-search')
  await dialog.getByLabel('Welcher Name fällt dir ein?').fill('Qqq')
  await dialog.getByText('Dieser Name steht nicht in der Liste.').waitFor()
  await dialog.getByRole('button', { name: 'Schließen' }).click()
  if (inFront !== 'Kathrin') expect(await frontName(alice)).toBe(inFront)

  await goTo(alice, 'Bewerten')
  await alice.getByRole('button', { name: '3 Sterne' }).click()
  await goTo(alice, 'Entdecken')
  // Stars are safe from a stray tap; an unrated like can be taken back.
  await alice.getByRole('button', { name: 'Name suchen' }).click()
  await dialog.getByLabel('Welcher Name fällt dir ein?').fill('Kathrin')
  await dialog.getByText('3 Sterne').waitFor()
  expect(await heart.isDisabled()).toBe(true)
  const katharina = dialog.getByRole('button', { name: 'Katharina gefällt mir', exact: true })
  await dialog.getByLabel('Welcher Name fällt dir ein?').fill('Katharina')
  await katharina.click()
  await expect.poll(() => katharina.getAttribute('aria-pressed')).toBe('true')
  await katharina.click()
  await expect.poll(() => katharina.getAttribute('aria-pressed')).toBe('false')
  await expect.poll(async () => (await pool.query(
    `select n.name from private.swipes s join private.names n on n.id = s.name_id
     where s.liked and n.name in ('Kathrin', 'Katharina') and s.stars = 3`)).rows).toEqual([{ name: 'Kathrin' }])
})

it('shows only names of a chosen style', async () => {
  await startSearch(alice)
  await alice.getByRole('button', { name: 'Filter', exact: true }).click()
  const dialog = alice.getByRole('dialog', { name: 'Namen filtern' })
  await dialog.getByText('Stil und Tradition').click()
  await dialog.getByRole('checkbox', { name: 'Italienisch' }).check()
  await dialog.getByRole('checkbox', { name: 'Ohne religiösen Bezug' }).check()
  await dialog.getByLabel('Auch Namen ohne Zuordnung zeigen').waitFor()
  await screenshot(alice, '14-styles')
  await dialog.getByRole('button', { name: /neue Namen anzeigen/ }).click()
  await alice.getByRole('button', { name: 'Filter (2)' }).waitFor()
  await alice.getByRole('button', { name: 'Mehr zum Namen' }).click()
  await alice.getByText(/^Stil:.*Italienisch/).waitFor()
  const styles = await pool.query('select styles from private.names where name = $1', [await frontName(alice)])
  expect(styles.rows[0].styles).toContain('italian')
  expect(styles.rows[0].styles).not.toContain('christian')
  const filtered = await frontName(alice)

  // A copy saved by an app version without styles is replaced, although the list itself has not changed.
  await alice.evaluate(() => new Promise<void>((resolve, reject) => {
    const open = indexedDB.open('baby-name-finder')
    open.onsuccess = () => {
      const store = open.result.transaction('data', 'readwrite').objectStore('data')
      const get = store.get('catalog:de:girl')
      get.onsuccess = () => {
        const { version, names } = get.result
        const put = store.put({ version, names: names.map(({ styles: _, ...name }: { styles: string[] }) => name) }, 'catalog:de:girl')
        put.onsuccess = () => { open.result.close(); resolve() }
        put.onerror = () => reject(put.error)
      }
    }
  }))
  await alice.reload()
  await alice.locator('.front').waitFor()
  expect(await frontName(alice)).toBe(filtered)

  // A new list arrives while the app stays open.
  await alice.getByRole('button', { name: 'Mehr zum Namen' }).click()
  const { rows: [{ count }] } = await pool.query('select count from private.names where name = $1', [filtered])
  await pool.query('update private.names set count = 987654 where name = $1', [filtered])
  await pool.query('update private.catalogs set version = version + 1')
  await alice.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await alice.getByText(/987.654-mal vergeben/).waitFor()
  await pool.query('update private.names set count = $2 where name = $1', [filtered, count])
})

it('offers to install the app after a few names', async () => {
  await startSearch(alice)
  // Headless browsers never offer an installation themselves.
  await alice.evaluate(() => {
    const event = Object.assign(new Event('beforeinstallprompt'), {
      prompt: async () => { document.title = 'prompted'; return { outcome: 'dismissed' } },
    })
    window.dispatchEvent(event)
  })
  const hint = alice.getByRole('complementary', { name: 'Als App aufs Handy?' })
  for (let i = 0; i < 4; i++) await decide(alice, 'Gefällt mir nicht')
  expect(await hint.count()).toBe(0)
  await decide(alice, 'Gefällt mir nicht')
  await hint.waitFor()
  await screenshot(alice, '15-install')
  await decide(alice, 'Gefällt mir') // The hint leaves the buttons free.
  await hint.getByRole('button', { name: 'Installieren' }).click()
  await expect.poll(() => alice.title()).toBe('prompted')
  await hint.waitFor({ state: 'detached' })
})

it('explains the installation on an iPhone before the first search', async () => {
  const iphone = await openPhone({ userAgent: devices['iPhone 15']!.userAgent })
  await iphone.goto(APP)
  const hint = iphone.getByRole('complementary', { name: 'Als App aufs Handy?' })
  await screenshot(iphone, '16-install-iphone')
  await hint.getByRole('button', { name: 'Später' }).click()
  await startSearch(iphone)
  for (let i = 0; i < 5; i++) await decide(iphone, 'Gefällt mir nicht')
  expect(await hint.count()).toBe(0)
  await iphone.evaluate(() => localStorage.removeItem('bnf-install-hint-paused-until'))
  await iphone.reload()
  await hint.getByRole('button', { name: 'So geht’s' }).click()
  await hint.getByText('Wähle „Zum Home-Bildschirm“.').waitFor()
  await screenshot(iphone, '17-install-steps')
  await hint.getByRole('link', { name: 'Zum Zugangslink' }).click()
  await iphone.getByRole('button', { name: 'Zugangslink erstellen' }).waitFor()
})

it('starts without a network once installed', async () => {
  await startSearch(alice)
  await alice.evaluate(() => navigator.serviceWorker.ready.then(() => {}))
  await expect.poll(() => alice.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)
  await alice.context().setOffline(true)
  await alice.reload()
  await alice.locator('.front').waitFor()
})

it('offers a new version while the app stays open', async () => {
  await startSearch(alice)
  await alice.evaluate(() => navigator.serviceWorker.ready.then(() => {}))
  await expect.poll(() => alice.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true)
  await goTo(alice, 'Mehr')
  const search = alice.getByRole('button', { name: 'Nach Update suchen' })
  await search.click()
  await alice.getByText('Du hast die neueste Version.').waitFor()
  const update = alice.getByRole('button', { name: 'Jetzt aktualisieren' })
  expect(await update.count()).toBe(0)

  // Twice, because the second update must be noticed as reliably as the first.
  for (const version of [1, 2]) {
    appendFileSync('dist/sw.js', `\n// version ${version}`)
    if (version === 1) await search.click()
    else await alice.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await update.waitFor()
    await Promise.all([alice.waitForEvent('load'), update.click()])
    await search.waitFor()
    expect(await update.count()).toBe(0)
  }
})

it('moves to a new phone by pasting the access link', async () => {
  await startSearch(alice)
  const name = await decide(alice, 'Gefällt mir')
  await goTo(alice, 'Mehr')
  await alice.getByRole('button', { name: 'Zugangslink erstellen' }).click()
  const link = await alice.getByLabel('Dein Zugangslink').inputValue()

  await bob.goto(APP)
  await bob.getByLabel('Link', { exact: true }).fill(link)
  await bob.getByRole('button', { name: 'Link öffnen' }).click()
  await bob.getByRole('button', { name: 'Zugang übernehmen' }).click()
  await bob.locator('.front').waitFor()
  await goTo(bob, 'Ergebnisse')
  await bob.getByText(name, { exact: true }).waitFor()
})

it('replaces the partner, adds a second child and switches the language', async () => {
  await startSearch(alice)
  await bob.goto(await createInvite(alice))
  await bob.getByRole('button', { name: 'Mitmachen' }).click()
  await alice.getByRole('button', { name: 'Jemand anderen einladen' }).click()
  await alice.getByRole('button', { name: 'Entfernen und neu einladen' }).click()
  await alice.getByLabel('Dein Einladungslink').waitFor()
  await bob.getByText('Du bist nicht mehr Teil der gemeinsamen Suche.').waitFor()

  await alice.getByRole('button', { name: 'Neue Suche für ein weiteres Kind' }).click()
  const dialog = alice.getByRole('dialog')
  await dialog.getByRole('radio', { name: 'Noch offen' }).check()
  await dialog.getByLabel('Wie soll die Suche heißen?').fill('Zwerg')
  await dialog.getByRole('button', { name: 'Los geht’s' }).click()
  await alice.locator('li').getByText('Zwerg').waitFor()
  await screenshot(alice, '7-more')
  await alice.getByLabel('Sprache').selectOption('en')
  await goTo(alice, 'Discover')
  await alice.getByRole('button', { name: 'Boys' }).click()
  await alice.getByText('This list is on its way').waitFor()
})

it('lets only the admin upload a list', async () => {
  const admin = await createUser(pool, 'admin@example.org')
  await alice.goto(`${APP}#/admin`)
  await alice.getByLabel('E-Mail').fill('admin@example.org')
  await alice.getByLabel('Passwort').fill('secret')
  await alice.getByRole('button', { name: 'Anmelden' }).click()
  await alice.getByText('Dieses Konto hat keine Admin-Rechte.').waitFor()

  await pool.query('insert into private.admins values ($1)', [admin])
  await alice.reload()
  await alice.getByLabel('CSV-Datei').setInputFiles({
    name: 'x.csv', mimeType: 'text/csv', buffer: Buffer.from('name;count;meaning_de\nLuka;900;\nLucas;1000;der aus Lukanien\nLukas;3;\n'),
  })
  await alice.getByRole('combobox', { name: 'Liste' }).selectOption('boy')
  await alice.getByLabel(/Seltene Schreibvarianten/).check()
  await alice.getByText('2 Namen, davon 1 mit Bedeutung').waitFor()
  await alice.getByRole('button', { name: 'Importieren' }).click()
  await alice.getByText('2 Namen importiert').waitFor()
  await alice.locator('tbody tr', { hasText: /^de\s*Buben\s*2\s*1$/ }).waitFor()
  await screenshot(alice, '8-admin')
})
