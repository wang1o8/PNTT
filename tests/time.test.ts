import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh, advance, resume, craft} from '../src/core/world'

const HOUR = 3600 * 1000
const T0 = 1_700_000_000_000

test('resume 0 giờ không thay đổi tài nguyên hay NPC', () => {
  const w = fresh(T0)
  const elapsed = resume(w, T0)
  assert.equal(elapsed, 0)
  assert.equal(w.age, 0)
  assert.equal(w.grass, 0)
  assert.equal(w.flower, 0)
  assert.equal(w.qi, 0)
  assert.equal(w.npc, 0)
})

test('resume 6 giờ cộng đúng tài nguyên cơ bản và chu kỳ NPC', () => {
  const w = fresh(T0)
  const elapsed = resume(w, T0 + 6 * HOUR)
  assert.equal(elapsed, 6 * 3600)
  assert.equal(w.age, 21600)
  assert.equal(w.grass, 21600 / 120)
  assert.equal(w.flower, 21600 / 300)
  assert.equal(w.qi, 21600 / 60)
  assert.equal(w.npc, 21600 / 600)
})

test('resume 24 / 48 / 72 / 168 giờ chịu đúng trần mặc định 24 giờ cho cả tài nguyên và NPC', () => {
  for (const hours of [24, 48, 72, 168]) {
    const w = fresh(T0)
    w.win = true
    w.farm = true
    w.team = ['Dao']
    w.worker = 'Dao'
    const elapsed = resume(w, T0 + hours * HOUR)
    assert.equal(elapsed, 24 * 3600, `hours=${hours} phải bị chặn tại 24h`)
    assert.equal(w.age, 86400)
    assert.equal(w.npc, 86400 / 600)
    assert.equal(w.mission, 86400 / 90)
    assert.equal(w.grass, 86400 / 120 + 86400 / 20 + (86400 / 90) * 2)
    assert.equal(w.flower, 86400 / 300 + 86400 / 50 + 86400 / 90)
    assert.equal(w.qi, 86400 / 60 + (86400 / 15) * 2)
  }
})

test('dữ liệu thử giới hạn nâng cấp 48 giờ và 72 giờ chặn 168 giờ đúng trần', () => {
  for (const limit of [48, 72] as const) {
    const w = fresh(T0)
    w.limit = limit
    const elapsed = resume(w, T0 + 168 * HOUR)
    const capSec = limit * 3600
    assert.equal(elapsed, capSec)
    assert.equal(w.age, capSec)
    assert.equal(w.grass, capSec / 120)
    assert.equal(w.flower, capSec / 300)
    assert.equal(w.qi, capSec / 60)
    assert.equal(w.npc, capSec / 600)
  }
})

test('đồng hồ lùi không cộng tài nguyên và không hạ stamp', () => {
  const w = fresh(T0)
  resume(w, T0 + 2 * HOUR)
  const snap = {...w}
  const back = resume(w, T0 - 5 * HOUR)
  assert.equal(back, 0)
  assert.deepEqual(w, snap)
  // Khi đồng hồ quay lại đúng mốc trước khi lùi, vẫn không cộng trùng
  const returnNow = resume(w, T0 + 2 * HOUR)
  assert.equal(returnNow, 0)
  assert.deepEqual(w, snap)
})

test('mở lại liên tiếp không cộng trùng tài nguyên, NPC hay nhiệm vụ', () => {
  const split = fresh(T0)
  split.team = ['Dao']
  split.worker = 'Dao'
  split.win = true
  split.farm = true

  const single = fresh(T0)
  single.team = ['Dao']
  single.worker = 'Dao'
  single.win = true
  single.farm = true

  // Mở lại 6 lần liên tiếp mỗi 37 phút (tổng 222 phút = 13320 giây)
  let t = T0
  for (let i = 0; i < 6; i++) {
    t += 37 * 60 * 1000
    resume(split, t)
    // Gọi trùng tại cùng timestamp
    assert.equal(resume(split, t), 0)
  }
  resume(single, t)

  assert.equal(split.age, single.age)
  assert.equal(split.grass, single.grass)
  assert.equal(split.flower, single.flower)
  assert.equal(split.qi, single.qi)
  assert.equal(split.npc, single.npc)
  assert.equal(split.mission, single.mission)
  assert.equal(split.trip, single.trip)
})

test('hoàn tất mẻ đan đúng một lần và hoàn tất nhiệm vụ phái đi khi ngoại tuyến', () => {
  const w = fresh(T0)
  w.grass = 2
  w.flower = 1
  w.team = ['Dao']
  w.worker = 'Dao'
  assert.equal(craft(w), true)
  assert.equal(w.grass, 0)
  assert.equal(w.flower, 0)
  assert.equal(w.forge, 12)

  // Sau 5 giây chưa xong đan, chưa xong chuyến 90 giây
  advance(w, 5)
  assert.equal(w.forge, 7)
  assert.equal(w.pills, 0)
  assert.equal(w.mission, 0)
  assert.equal(w.trip, 5)

  // Sau thêm 90 giây (tổng 95 giây): đan xong đúng 1 viên, hoàn tất 1 chuyến, dư 5 giây
  advance(w, 90)
  assert.equal(w.forge, 0)
  assert.equal(w.pills, 1)
  assert.equal(w.mission, 1)
  assert.equal(w.trip, 5)
  assert.equal(w.grass, 2)
  assert.equal(w.flower, 1)

  // Tiến thêm 60 giây không sinh thêm viên đan nào
  advance(w, 60)
  assert.equal(w.pills, 1)
})
