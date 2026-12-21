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

const PORT = 4182
const URL = `http://127.0.0.1:${PORT}/`
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

async function tapKey(page, key, ms = 70) {
  await page.keyboard.down(key)
  await wait(ms)
  await page.keyboard.up(key)
}

async function textOrEmpty(locator) {
  if ((await locator.count()) === 0) return ''
  return (await locator.first().textContent({timeout: 500}).catch(() => '')) || ''
}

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

async function fightWaveAndBoss(page, opts = {}) {
  let bossSpawned = false
  let bossEnragedSeen = false
  let bossShotTaken = false
  let victorySeen = false

  for (let step = 0; step < 260; step++) {
    const h2 = await textOrEmpty(page.locator('.panel h2'))
    if (h2.includes('Chinh phục Trúc Lâm')) {
      victorySeen = true
      break
    }
    if (h2.includes('Trọng thương')) {
      await page.locator('.panel button.gold', {hasText: 'Thử lại'}).click()
      await wait(300)
      await page.keyboard.press('1')
      continue
    }

    const placeTitle = (await textOrEmpty(page.locator('.place b'))).trim()
    if (placeTitle.includes('Lang Vương')) {
      if (!bossSpawned) {
        bossSpawned = true
        await page.keyboard.down('a')
        await wait(550)
        await page.keyboard.up('a')
      }
      const bossHpText = (await textOrEmpty(page.locator('.place .bar span'))).trim()
      const bossHp = Number(bossHpText) || 850
      if (bossHp <= 425 && !bossEnragedSeen) {
        bossEnragedSeen = true
        if (opts.shotBoss && !bossShotTaken) {
          await page.mouse.move(620, 400)
          await tapKey(page, 'q', 50)
          await tapKey(page, 'r', 50)
          await wait(120)
          await page.screenshot({path: path.join(ART, opts.shotBoss)})
          bossShotTaken = true
        }
      }
    }

    if (step % 15 === 0) await page.keyboard.press('5')
    const aims = [[520, 410], [680, 390], [840, 370], [440, 420]]
    const [aimX, aimY] = aims[step % aims.length]
    await page.mouse.move(aimX, aimY)
    await page.mouse.down({button: 'left'})
    if (step % 3 === 0) await tapKey(page, 'q', 50)
    if (step % 4 === 0) await tapKey(page, 'e', 50)
    if (step % 5 === 0) await tapKey(page, 'r', 50)
    if (step % 5 === 0) {
      const moveKey = step % 10 === 0 ? 'w' : 's'
      await page.keyboard.down(moveKey)
      await tapKey(page, 'Space', 50)
      await wait(70)
      await page.keyboard.up(moveKey)
    } else {
      await wait(140)
    }
    await page.mouse.up({button: 'left'})
  }

  return {bossSpawned, bossEnragedSeen, victorySeen}
}

async function readIdb(page) {
  return page.evaluate(async () => {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open('keyval-store')
      req.onerror = () => reject(req.error)
      req.onsuccess = () => {
        const db = req.result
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

async function run() {
  const server = await startPreview()
  const browser = await chromium.launch({headless: true})
  const consoleErrors = []
  const pageErrors = []

  try {
    const ctx = await browser.newContext({viewport: {width: 1280, height: 720}})
    const page = await ctx.newPage()
    page.on('console', (m) => {
      if (m.type() === 'error') consoleErrors.push(m.text())
    })
    page.on('pageerror', (e) => pageErrors.push(String(e)))

    await page.goto(URL, {waitUntil: 'networkidle'})
    await page.locator('button.gold.large:not([disabled])').waitFor({timeout: 15000})
    await page.evaluate(() => navigator.serviceWorker?.ready)
    await wait(300)

    const loadedFonts = await page.evaluate(async () => {
      await document.fonts.ready
      return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight} ${f.style}`)
    })

    await page.locator('button.gold.large').click()
    await page.locator('.panel button.gold').click() // close help

    // Recruit Dao Chi in Town
    await page.keyboard.down('d')
    await page.keyboard.down('w')
    await wait(900)
    await page.keyboard.up('d')
    await page.keyboard.up('w')
    await wait(200)
    await tapKey(page, 'f')
    await page.locator('.panel h2', {hasText: 'Đào Chi'}).waitFor({timeout: 5000})
    await page.locator('.panel button.gold', {hasText: 'Mời Đào Chi đồng hành'}).click()
    await page.locator('.panel button.gold').click()
    await wait(300)

    await page.screenshot({path: path.join(ART, 'town-720p.png')})

    // Travel to Forest via Map (verify menu does not click-attack)
    await page.keyboard.press('m')
    await page.locator('.places button', {hasText: 'Trúc Lâm'}).click()
    await wait(300)

    const beforeFirstBoss = (await readIdb(page)).current

    // First clear boss (Wave 1 + Phase 2 + Victory)
    const clear1 = await fightWaveAndBoss(page, {shotBoss: 'boss-720p.png'})
    assert.equal(clear1.victorySeen, true, 'Phải thắng Lang Vương lần đầu')
    await wait(300)
    const victoryText1 = (await page.locator('.panel').textContent())?.trim()
    await page.screenshot({path: path.join(ART, 'victory-first-720p.png')})
    const afterFirstBoss = (await readIdb(page)).current

    // Go Home & enable AFK
    await page.locator('.panel button.gold', {hasText: 'Bật AFK và về động phủ'}).click()
    await wait(300)

    // Craft Tụ Linh Đan & ascend Trúc Cơ
    await page.keyboard.press('i')
    await page.locator('.panel button.gold', {hasText: 'Mở lò luyện đan'}).click()
    await page.locator('.panel button', {hasText: 'Nhóm lửa luyện đan'}).click()
    await wait(13500)
    await page.locator('.panel button.gold', {hasText: 'Đột phá Trúc Cơ'}).click()
    await page.locator('.panel h2', {hasText: 'Đột phá thành công'}).waitFor()
    await wait(300)
    await page.screenshot({path: path.join(ART, 'home-breakthrough-720p.png')})
    await page.locator('.panel button.close').click()
    await wait(300)

    // Rematch boss via Map -> verify no duplicate conquest reward!
    await page.keyboard.press('m')
    const forestCardText = (await page.locator('.places button', {hasText: 'Trúc Lâm'}).textContent())?.trim()
    await page.locator('.places button', {hasText: 'Trúc Lâm'}).click()
    await wait(300)

    const beforeRematch = (await readIdb(page)).current
    const clear2 = await fightWaveAndBoss(page, {})
    assert.equal(clear2.victorySeen, true, 'Phải thắng Lang Vương tái đấu')
    await wait(300)
    const victoryText2 = (await page.locator('.panel').textContent())?.trim()
    await page.screenshot({path: path.join(ART, 'victory-rematch-720p.png')})
    const afterRematch = (await readIdb(page)).current

    assert.equal(afterRematch.core, beforeRematch.core, 'Tái đấu không được cộng thêm yêu hạch')
    assert.equal(afterRematch.flower, beforeRematch.flower, 'Tái đấu không được cộng thêm Vân hoa')
    assert.equal(afterRematch.wonAt, beforeRematch.wonAt, 'Tái đấu không được đổi wonAt')

    // Go back Home, verify offline reload works cleanly with bundled fonts at 1080p!
    await page.locator('.panel button.gold', {hasText: 'Về động phủ'}).click()
    await wait(400)
    await ctx.setOffline(true)
    await page.reload({waitUntil: 'domcontentloaded'})
    await page.locator('button.gold.large:not([disabled])').waitFor({timeout: 15000})
    await page.locator('button.gold.large').click()
    await wait(500)
    await page.setViewportSize({width: 1920, height: 1080})
    await wait(400)
    await page.screenshot({path: path.join(ART, 'home-offline-1080p.png')})

    // Also capture 1080p Town check
    await page.keyboard.press('m')
    await page.locator('.places button', {hasText: 'Thanh Khê trấn'}).click()
    await wait(400)
    await page.screenshot({path: path.join(ART, 'town-1080p.png')})

    const fontsAfterOffline = await page.evaluate(async () => {
      await document.fonts.ready
      return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight} ${f.style}`)
    })

    const report = {
      loadedFonts,
      fontsAfterOffline,
      forestCardText,
      firstClear: {
        ...clear1,
        victoryText: victoryText1,
        before: {qi: beforeFirstBoss.qi, grass: beforeFirstBoss.grass, flower: beforeFirstBoss.flower, core: beforeFirstBoss.core, win: beforeFirstBoss.win},
        after: {qi: afterFirstBoss.qi, grass: afterFirstBoss.grass, flower: afterFirstBoss.flower, core: afterFirstBoss.core, win: afterFirstBoss.win, wonAt: afterFirstBoss.wonAt},
      },
      rematch: {
        ...clear2,
        victoryText: victoryText2,
        before: {qi: beforeRematch.qi, grass: beforeRematch.grass, flower: beforeRematch.flower, core: beforeRematch.core, wonAt: beforeRematch.wonAt},
        after: {qi: afterRematch.qi, grass: afterRematch.grass, flower: afterRematch.flower, core: afterRematch.core, wonAt: afterRematch.wonAt},
        delta: {
          qi: afterRematch.qi - beforeRematch.qi,
          grass: afterRematch.grass - beforeRematch.grass,
          flower: afterRematch.flower - beforeRematch.flower,
          core: afterRematch.core - beforeRematch.core,
        },
      },
      consoleErrors,
      pageErrors,
    }

    assert.equal(consoleErrors.length, 0, 'Không được có console error')
    assert.equal(pageErrors.length, 0, 'Không được có page error')

    writeFileSync(path.join(ART, 'e2e-web-002.json'), JSON.stringify(report, null, 2))
    console.log(JSON.stringify(report, null, 2))
    await ctx.close()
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
