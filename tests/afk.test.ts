import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh, advance, resume, isLiveForestCombat} from '../src/core/world'

test('isLiveForestCombat chỉ bật khi đang trong Trúc Lâm, không mở menu và tab hiển thị', () => {
  assert.equal(isLiveForestCombat('Forest', '', false), true)
  assert.equal(isLiveForestCombat('Forest', 'options', false), false)
  assert.equal(isLiveForestCombat('Forest', 'victory', false), false)
  assert.equal(isLiveForestCombat('Forest', '', true), false)
  assert.equal(isLiveForestCombat('Town', '', false), false)
  assert.equal(isLiveForestCombat('Home', '', false), false)
})

test('đánh trực tiếp trong rừng không cộng song song sản lượng farm nền nhưng vẫn chạy dược viên, tu vi cơ bản, NPC, nhiệm vụ và đan', () => {
  const w = fresh(1000)
  w.win = true
  w.farm = true
  w.team = ['Dao']
  w.worker = 'Dao'
  w.forge = 12

  // 60 giây đánh trực tiếp trong rừng
  advance(w, 60, {liveForest: true})
  assert.equal(w.age, 60)
  assert.equal(w.qi, 1) // Chỉ 1 qi nền, KHÔNG cộng +8 qi farm nền
  assert.equal(w.grass, 0) // KHÔNG cộng +3 grass farm nền
  assert.equal(w.flower, 0) // KHÔNG cộng +1 flower farm nền
  assert.equal(w.forge, 0)
  assert.equal(w.pills, 1)
  assert.equal(w.trip, 60)

  // Rời rừng về động phủ 60 giây tiếp theo -> tính đúng 1 lần farm nền cho 60 giây rời rừng
  advance(w, 60, {liveForest: false})
  assert.equal(w.age, 120)
  assert.equal(w.qi, 1 + 1 + 8) // 2 nền (120s) + 8 farm nền (60s..120s)
  assert.equal(w.grass, 1 + 3 + 2) // 1 nền (tại 120s) + 3 farm nền (60s..120s) + 2 từ nhiệm vụ (90s)
  assert.equal(w.flower, 1 + 1) // 1 farm nền (tại 100s) + 1 từ nhiệm vụ (90s)
  assert.equal(w.mission, 1)
  assert.equal(w.win, true)
  assert.equal(w.kills, 0) // Farm nền không tự giết boss mới
})

test('resume ngoại tuyến vẫn áp dụng farm nền đã mở và tôn trọng trần 24/48/72 giờ cho cả người chơi và NPC', () => {
  const t0 = 1_700_000_000_000
  for (const limit of [24, 48, 72] as const) {
    const w = fresh(t0)
    w.limit = limit
    w.win = true
    w.farm = true
    const elapsed = resume(w, t0 + 168 * 3600 * 1000)
    const cap = limit * 3600
    assert.equal(elapsed, cap)
    assert.equal(w.npc, cap / 600)
    assert.equal(w.qi, cap / 60 + (cap / 15) * 2)
    assert.equal(w.kills, 0)
  }
})
