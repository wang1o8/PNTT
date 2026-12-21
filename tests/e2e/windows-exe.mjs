import {createRequire} from 'node:module'
import {mkdirSync, rmSync, writeFileSync} from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'

const require = createRequire(import.meta.url)
const {_electron: electron} = require('playwright')

const ROOT = path.resolve(import.meta.dirname, '..', '..')
const EXE = path.join(ROOT, 'out', 'VanHanh-win32-x64', 'VanHanh.exe')
const ART = path.join(ROOT, 'artifacts', 'bridge', '002')
const USER_DATA = path.join(ART, '.win-profile-tmp')

mkdirSync(ART, {recursive: true})
rmSync(USER_DATA, {recursive: true, force: true})
mkdirSync(USER_DATA, {recursive: true})

const wait = (ms) => new Promise((r) => setTimeout(r, ms))

async function run() {
  const errors1 = []
  const errors2 = []

  const app1 = await electron.launch({
    executablePath: EXE,
    args: [`--user-data-dir=${USER_DATA}`],
  })
  let joined = ''
  let fontsLoaded = []
  try {
    const win1 = await app1.firstWindow()
    win1.on('pageerror', (e) => errors1.push(String(e)))
    win1.on('console', (m) => {
      if (m.type() === 'error') errors1.push(m.text())
    })
    await win1.context().setOffline(true)
    await win1.locator('button.gold.large:not([disabled])').waitFor({timeout: 20000})
    fontsLoaded = await win1.evaluate(async () => {
      await document.fonts.ready
      return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family} ${f.weight} ${f.style}`)
    })
    await win1.locator('button.gold.large').click()
    await win1.locator('.panel button.gold').click() // close help
    await win1.keyboard.press('g')
    await win1.locator('.panel button.gold', {hasText: 'Dùng 1 tín vật'}).click()
    joined = (await win1.locator('.panel h3').textContent())?.trim() || ''
    await win1.locator('.panel button.gold').click()
    await wait(400)
    await win1.screenshot({path: path.join(ART, 'windows-town.png')})
    await win1.keyboard.press('Escape')
    await win1.locator('.panel button', {hasText: 'Lưu và trở lại'}).click()
    await wait(500)
  } finally {
    await app1.close()
  }

  await wait(700)

  const app2 = await electron.launch({
    executablePath: EXE,
    args: [`--user-data-dir=${USER_DATA}`],
  })
  let startText2 = ''
  let partyText = ''
  try {
    const win2 = await app2.firstWindow()
    win2.on('pageerror', (e) => errors2.push(String(e)))
    win2.on('console', (m) => {
      if (m.type() === 'error') errors2.push(m.text())
    })
    await win2.context().setOffline(true)
    await win2.locator('button.gold.large:not([disabled])').waitFor({timeout: 20000})
    startText2 = (await win2.locator('button.gold.large').textContent())?.trim() || ''
    await win2.locator('button.gold.large').click()
    await wait(400)
    await win2.keyboard.press('b')
    await win2.locator('.panel h2', {hasText: 'Đồng hành'}).waitFor({timeout: 5000})
    partyText = (await win2.locator('.panel .line').first().textContent())?.trim() || ''
    await win2.screenshot({path: path.join(ART, 'windows-reopen-party.png')})
  } finally {
    await app2.close()
  }

  rmSync(USER_DATA, {recursive: true, force: true})

  assert.equal(errors1.length, 0)
  assert.equal(errors2.length, 0)
  assert.match(partyText, new RegExp(joined))

  const report = {exe: EXE, joined, fontsLoaded, startText2, partyText, errors1, errors2}
  writeFileSync(path.join(ART, 'e2e-windows-002.json'), JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report, null, 2))
}

run()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
