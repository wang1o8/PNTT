import {ui, w, save, notify, maxHP} from '../core/state'
import {fresh, recruit, valid, craft, transcend, resume, advance, isLiveForestCombat, type Ally} from '../core/world'
import {type AreaId} from '../Area'
import {Character} from '../Character'
import {saveSession} from '../platform/session'
import {chime, sound} from '../game/audio'

let loopTimer: number | undefined

export function travel(id: AreaId) {
  w.area = id
  ui.nonce++
  ui.screen = ''
  ui.notice = ''
  ui.victory = null
  ui.order = 0
  ui.signal++
  sound(420, 0.35, 810)
  void save()
}

export function open(p: string) {
  ui.screen = p
  sound()
}

export function recruitOne(id: Ally) {
  if (!recruit(w, id)) return
  ui.selected = Character[id].name
  ui.nonce++
  ui.screen = 'joined'
  chime()
  void save()
}

export function brew() {
  if (craft(w)) {
    notify('Đã nhóm lửa · 12 giây')
    sound()
    void save()
  }
}

export function ascend() {
  if (transcend(w)) {
    ui.hp = maxHP()
    chime()
    open('level')
    void save()
  }
}

export function download() {
  const a = document.createElement('a')
  a.download = 'VanHanh-' + Date.now() + '.json'
  a.href = URL.createObjectURL(new Blob([JSON.stringify(w)], {type: 'application/json'}))
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

export async function restore(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  try {
    const data = JSON.parse(await file.text())
    if (!valid(data) || file.size > 100000) throw Error()
    if (confirm('Thay tiến trình hiện tại bằng bản lưu này?')) {
      await saveSession.importWorld(data)
      location.reload()
    }
  } catch {
    notify('Tệp không hợp lệ hoặc không ghi được.')
  } finally {
    input.value = ''
  }
}

export function reloadSafely() {
  saveSession.releaseLock()
  location.reload()
}

export async function init() {
  try {
    const loaded = await saveSession.inspect()
    if (loaded.world) {
      Object.assign(w, loaded.world)
      if (loaded.recovered) {
        notify('Đã khôi phục từ bản lưu dự phòng.')
      }
      return true
    }
    return false
  } catch {
    ui.error = 'Không đọc được bản lưu. Kiểm tra quyền lưu trữ.'
    return false
  }
}

function catchup() {
  if (!saveSession.active || saveSession.conflict || saveSession.importing) return
  const g = w.grass
  const b = w.flower
  const q = w.qi
  const n = w.npc
  const t = resume(w)
  if (t >= 30) {
    ui.report =
      Math.floor(t / 3600) +
      ' giờ ' +
      (Math.floor(t / 60) % 60) +
      ' phút ' +
      (t % 60) +
      ' giây · Giới hạn ' +
      w.limit +
      ' giờ\n+' +
      (w.grass - g) +
      ' Linh thảo   ·   +' +
      (w.flower - b) +
      ' Vân hoa   ·   +' +
      (w.qi - q) +
      ' Tu vi\nTu sĩ Thanh Khê đã tu luyện thêm ' +
      (w.npc - n) +
      ' chu kỳ.'
    if (!ui.screen) ui.screen = 'report'
  }
  void save()
}

export async function start() {
  if (ui.started || ui.conflict) return
  const result = await saveSession.begin(() => fresh())
  if (!result.ok) {
    ui.conflict = result.message
    ui.error = result.message
    return
  }

  Object.assign(w, result.world)
  ui.error = ''
  ui.conflict = ''
  ui.started = true
  ui.screen = ''
  ui.nonce++

  if (result.recovered) {
    notify('Đã khôi phục từ bản lưu dự phòng.')
  }
  if (result.hasSave) {
    catchup()
  } else {
    ui.screen = 'help'
    void save()
  }

  let time = Date.now()
  if (loopTimer != null) clearInterval(loopTimer)
  loopTimer = window.setInterval(() => {
    if (document.hidden || !saveSession.active || saveSession.conflict || saveSession.importing) return
    const now = Date.now()
    const seconds = Math.floor((now - time) / 1000)
    if (seconds < 1) return
    time += seconds * 1000
    const left = w.forge
    const liveForest = isLiveForestCombat(w.area, ui.screen, document.hidden)
    advance(w, Math.min(seconds, 3600 * w.limit), {liveForest})
    if (left && !w.forge) {
      chime()
      notify('Đã luyện thành Tụ Linh Đan')
      void save()
    }
    if (w.age % 5 === 0) void save()
  }, 500)

  document.addEventListener('visibilitychange', () => {
    if (!saveSession.active || saveSession.conflict || saveSession.importing) return
    if (document.hidden) {
      void save()
    } else {
      catchup()
      time = Date.now()
    }
  })

  window.addEventListener('pagehide', () => {
    if (!document.hidden && saveSession.active && !saveSession.conflict && !saveSession.importing) {
      void save()
    }
  })
}
