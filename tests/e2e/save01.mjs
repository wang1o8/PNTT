import {createRequire} from 'node:module'
import {spawn} from 'node:child_process'
import {mkdirSync, writeFileSync} from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'

const require = createRequire(import.meta.url)
const {chromium} = require('playwright')

const ROOT = path.resolve(import.meta.dirname, '..', '..')
const ART = path.join(ROOT, 'artifacts', 'bridge', '002')
mkdirSync(ART, {recursive: true})

const PORT = 4181
const URL = `http://127.0.0.1:${PORT}/`
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

async function startPreview() {
  const viteBin = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js')
  const proc = spawn(process.execPath, [viteBin, 'preview', '--port', String(PORT), '--strictPort', '--host', '127.0.0.1'], {
    cwd: ROOT,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(URL)
      if (r.ok) return proc
    } catch {}
    await wait(250)
  }
  return proc
}

async function readIdb(page) {
  return page.evaluate(async () => {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('keyval-store')
      req.onerror = () => reject(req.error)
      req.onsuccess = () => {
        const db = req.result
        if (!db.objectStoreNames.contains('keyval')) {
          db.close()
          resolve(null)
          return
        }
        const tx = db.transaction('keyval', 'readonly')
        const g = tx.objectStore('keyval').get('van-hanh-v1')
        g.onsuccess = () => {
          db.close()
          resolve(g.result || null)
        }
        g.onerror = () => {
          db.close()
          reject(g.error)
        }
      }
    })
  })
}

async function writeRawIdb(page, value) {
  return page.evaluate(async (val) => {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('keyval-store', 1)
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains('keyval')) {
          req.result.createObjectStore('keyval')
        }
      }
      req.onerror = () => reject(req.error)
      req.onsuccess = () => {
        const db = req.result
        const tx = db.transaction('keyval', 'readwrite')
        tx.objectStore('keyval').put(val, 'van-hanh-v1')
        tx.oncomplete = () => {
          db.close()
          resolve(true)
        }
        tx.onerror = () => {
          db.close()
          reject(tx.error)
        }
      }
    })
  }, value)
}

async function run() {
  const server = await startPreview()
  const browser = await chromium.launch({headless: true})
  const results = {}

  try {
    // 1. Fresh save: A and B open simultaneously -> A recruits -> B clicks start while A is still open -> B blocked, IDB intact -> Close A -> B reloads safely -> B has A's team
    const ctx1 = await browser.newContext({viewport: {width: 1280, height: 720}})
    const pageA = await ctx1.newPage()
    const pageB = await ctx1.newPage()

    await Promise.all([
      pageA.goto(URL, {waitUntil: 'networkidle'}),
      pageB.goto(URL, {waitUntil: 'networkidle'}),
    ])
    await Promise.all([
      pageA.locator('button.gold.large:not([disabled])').waitFor({timeout: 15000}),
      pageB.locator('button.gold.large:not([disabled])').waitFor({timeout: 15000}),
    ])

    await pageA.locator('button.gold.large').click()
    await pageA.locator('.panel button.gold').click() // close help
    await pageA.keyboard.press('g')
    await pageA.locator('.panel button.gold', {hasText: 'Dùng 1 tín vật'}).click()
    const joinedA = (await pageA.locator('.panel h3').textContent())?.trim()
    await pageA.locator('.panel button.gold').click()
    await wait(500)

    const afterA = await readIdb(pageA)
    assert.equal(afterA.current.team.length, 1)
    assert.equal(afterA.current.ticket, 0)
    const revAfterA = afterA.rev

    // B (still on stale start screen) clicks Start while A is alive
    await pageB.locator('button.gold.large').click()
    await pageB.locator('.conflictPanel').waitFor({timeout: 5000})
    const conflictTitle = (await pageB.locator('.conflictPanel h2').textContent())?.trim()
    await wait(400)

    const afterBBlocked = await readIdb(pageA)
    assert.deepEqual(afterBBlocked.current.team, afterA.current.team)
    assert.equal(afterBBlocked.current.ticket, 0)
    assert.equal(afterBBlocked.rev, revAfterA)

    // Screenshot of ConflictBanner protection
    await pageB.screenshot({path: path.join(ART, 'save-conflict.png')})

    // Close A, then click safe reload on B and enter game -> must load A's exact team & ticket
    await pageA.close()
    await wait(300)
    await pageB.locator('.conflictPanel button.gold', {hasText: 'Mở lại an toàn'}).click()
    await pageB.waitForLoadState('domcontentloaded')
    await pageB.locator('button.gold.large:not([disabled])').waitFor({timeout: 15000})
    await pageB.locator('button.gold.large').click()
    await wait(400)

    const afterBTakeover = await readIdb(pageB)
    assert.deepEqual(afterBTakeover.current.team, afterA.current.team)
    assert.equal(afterBTakeover.current.ticket, 0)
    results.case1_fresh_two_tabs = {
      joinedA,
      revAfterA,
      conflictTitle,
      teamAfterBlocked: afterBBlocked.current.team,
      ticketAfterBlocked: afterBBlocked.current.ticket,
      teamAfterTakeover: afterBTakeover.current.team,
      ticketAfterTakeover: afterBTakeover.current.ticket,
      revAfterTakeover: afterBTakeover.rev,
      pass: true,
    }
    await ctx1.close()

    // 2. Existing save: A2 and B2 both open same save; A2 recruits & spends ticket; A2 closes; B2 (stale start screen) clicks Start -> MUST re-read latest IDB and preserve A2's team!
    const ctx2 = await browser.newContext({viewport: {width: 1280, height: 720}})
    const seed = await ctx2.newPage()
    await seed.goto(URL, {waitUntil: 'networkidle'})
    await seed.locator('button.gold.large:not([disabled])').waitFor({timeout: 15000})
    await seed.locator('button.gold.large').click()
    await seed.locator('.panel button.gold').click()
    await seed.keyboard.press('Escape')
    await seed.locator('.panel button', {hasText: 'Lưu và trở lại'}).click()
    await wait(400)
    await seed.close()

    const pageA2 = await ctx2.newPage()
    const pageB2 = await ctx2.newPage()
    await Promise.all([
      pageA2.goto(URL, {waitUntil: 'networkidle'}),
      pageB2.goto(URL, {waitUntil: 'networkidle'}),
    ])
    await Promise.all([
      pageA2.locator('button.gold.large:not([disabled])').waitFor({timeout: 15000}),
      pageB2.locator('button.gold.large:not([disabled])').waitFor({timeout: 15000}),
    ])
    await pageA2.locator('button.gold.large').click()
    await wait(300)
    await pageA2.keyboard.press('g')
    await pageA2.locator('.panel button.gold', {hasText: 'Dùng 1 tín vật'}).click()
    await pageA2.locator('.panel button.gold').click()
    await wait(500)
    const afterA2 = await readIdb(pageA2)
    assert.equal(afterA2.current.team.length, 1)
    assert.equal(afterA2.current.ticket, 0)

    // Close A2 and click Start on stale B2 -> B2 must re-read IDB BEFORE catchup/save
    await pageA2.close()
    await wait(300)
    await pageB2.locator('button.gold.large').click()
    await wait(500)
    const afterB2 = await readIdb(pageB2)
    assert.deepEqual(afterB2.current.team, afterA2.current.team)
    assert.equal(afterB2.current.ticket, 0)
    results.case2_existing_stale_takeover = {
      teamAfterA2: afterA2.current.team,
      teamAfterB2Start: afterB2.current.team,
      ticketAfterB2Start: afterB2.current.ticket,
      revAfterA2: afterA2.rev,
      revAfterB2: afterB2.rev,
      pass: true,
    }
    await ctx2.close()

    // 3. Import a completely different save while playing -> verify pagehide does NOT overwrite imported save!
    const ctx3 = await browser.newContext({viewport: {width: 1280, height: 720}})
    const page3 = await ctx3.newPage()
    await page3.goto(URL, {waitUntil: 'networkidle'})
    await page3.locator('button.gold.large:not([disabled])').waitFor({timeout: 15000})
    await page3.locator('button.gold.large').click()
    await page3.locator('.panel button.gold').click()
    await wait(300)

    const importSave = {
      version: 1,
      stamp: Date.now(),
      age: 120,
      area: 'Home',
      team: ['Dao', 'Linh'],
      worker: '',
      ticket: 0,
      win: true,
      farm: true,
      grass: 789,
      flower: 12,
      core: 0,
      pills: 1,
      qi: 55,
      level: 1,
      forge: 0,
      boost: 0,
      trip: 0,
      limit: 48,
      herbs: 1,
      kills: 4,
      npc: 0,
      task: false,
      mission: 0,
      wonAt: 100,
    }
    const importPath = path.join(ART, 'tmp-import-save01.json')
    writeFileSync(importPath, JSON.stringify(importSave))
    page3.once('dialog', (d) => d.accept())
    await page3.keyboard.press('Escape')
    await page3.locator('.panel input[type="file"]').setInputFiles(importPath)
    await page3.waitForLoadState('domcontentloaded')
    await page3.locator('button.gold.large:not([disabled])').waitFor({timeout: 15000})
    await page3.locator('button.gold.large').click()
    await wait(500)
    const afterImport = await readIdb(page3)
    assert.equal(afterImport.current.grass, 789)
    assert.equal(afterImport.current.level, 1)
    assert.deepEqual(afterImport.current.team, ['Dao', 'Linh'])
    assert.equal(afterImport.current.limit, 48)
    results.case3_import_no_pagehide_overwrite = {
      grass: afterImport.current.grass,
      level: afterImport.current.level,
      team: afterImport.current.team,
      limit: afterImport.current.limit,
      previousPreserved: Boolean(afterImport.previous),
      pass: true,
    }
    await ctx3.close()

    // 4. Legacy v1 save (no rev/owner) + corrupt current fallback to previous
    const ctx4 = await browser.newContext({viewport: {width: 1280, height: 720}})
    const page4 = await ctx4.newPage()
    await page4.goto(URL, {waitUntil: 'networkidle'})
    await writeRawIdb(page4, {
      current: {broken: true},
      previous: {
        version: 1,
        stamp: Date.now(),
        age: 60,
        area: 'Town',
        team: ['Phong'],
        worker: '',
        ticket: 0,
        win: false,
        farm: false,
        grass: 99,
        flower: 5,
        core: 0,
        pills: 0,
        qi: 20,
        level: 0,
        forge: 0,
        boost: 0,
        trip: 0,
        limit: 24,
        herbs: 0,
        kills: 0,
        npc: 0,
        task: false,
        mission: 0,
        wonAt: 0,
      },
    })
    await page4.reload({waitUntil: 'networkidle'})
    await page4.locator('button.gold.large:not([disabled])').waitFor({timeout: 15000})
    const btnText = (await page4.locator('button.gold.large').textContent())?.trim()
    await page4.locator('button.gold.large').click()
    await wait(500)
    const recovered = await readIdb(page4)
    assert.equal(recovered.current.grass, 99)
    assert.deepEqual(recovered.current.team, ['Phong'])
    assert.ok(recovered.rev >= 1, 'Save v1 cũ phải được nâng lên rev >= 1')
    results.case4_legacy_backup_recovery = {
      btnText,
      grass: recovered.current.grass,
      team: recovered.current.team,
      upgradedRev: recovered.rev,
      pass: true,
    }
    await ctx4.close()

    writeFileSync(path.join(ART, 'save-01-after-fix.json'), JSON.stringify(results, null, 2))
    console.log(JSON.stringify(results, null, 2))
  } finally {
    await browser.close()
    try {
      spawn('taskkill', ['/pid', String(server.pid), '/T', '/F'], {stdio: 'ignore'})
    } catch {}
    server.kill()
  }
}

run()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
