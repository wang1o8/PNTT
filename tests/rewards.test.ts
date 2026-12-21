import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh, craft, advance, transcend} from '../src/core/world'
import {applyKillReward, resolveKillReward, formatReward} from '../src/core/rewards'

test('từ 0 tu vi hạ 3 quái rồi hạ Lang Vương lần đầu nhận đúng 101 tu vi và đủ đột phá', () => {
  const w = fresh(1000)
  w.age = 42

  const r1 = applyKillReward(w, 'Bat')
  const r2 = applyKillReward(w, 'Wolf')
  const r3 = applyKillReward(w, 'Bat')
  assert.equal(r1.qi, 12)
  assert.equal(r2.grass, 1)
  assert.equal(r3.firstClear, false)
  assert.equal(w.qi, 36)
  assert.equal(w.grass, 3)
  assert.equal(w.win, false)

  const boss = applyKillReward(w, 'Lord')
  assert.equal(boss.firstClear, true)
  assert.equal(boss.rematch, false)
  assert.equal(boss.qi, 65)
  assert.equal(boss.core, 1)
  assert.equal(boss.flower, 2)
  assert.equal(boss.grass, 0)
  assert.equal(formatReward(boss), '+65 tu vi　·　+1 yêu hạch　·　+2 Vân hoa')

  assert.equal(w.kills, 4)
  assert.equal(w.qi, 101)
  assert.equal(w.grass, 3)
  assert.equal(w.flower, 2)
  assert.equal(w.core, 1)
  assert.equal(w.win, true)
  assert.equal(w.wonAt, 42)

  // Đủ luyện Tụ Linh Đan và đột phá Trúc Cơ ngay sau khi xong 12s
  assert.equal(craft(w), true)
  advance(w, 12)
  assert.equal(w.pills, 1)
  assert.equal(transcend(w), true)
  assert.equal(w.level, 1)
  assert.equal(w.qi, 1)
})

test('tái đấu Lang Vương chỉ thưởng quái thường, không lặp thưởng chinh phục và không đổi wonAt', () => {
  const w = fresh(1000)
  w.win = true
  w.wonAt = 0 // Kiểm tra không dùng wonAt !== 0 thay cho win!
  w.age = 500
  w.qi = 10
  w.grass = 2
  w.flower = 1
  w.core = 0

  const rematch = applyKillReward(w, 'Lord')
  assert.equal(rematch.firstClear, false)
  assert.equal(rematch.rematch, true)
  assert.equal(rematch.qi, 12)
  assert.equal(rematch.grass, 1)
  assert.equal(rematch.flower, 0)
  assert.equal(rematch.core, 0)
  assert.equal(formatReward(rematch), '+12 tu vi　·　+1 Linh thảo')

  assert.equal(w.qi, 22)
  assert.equal(w.grass, 3)
  assert.equal(w.flower, 1)
  assert.equal(w.core, 0)
  assert.equal(w.wonAt, 0)
  assert.equal(w.win, true)
})

test('resolveKillReward là hàm thuần, nhất quán với đầu ra UI', () => {
  assert.deepEqual(resolveKillReward('Wolf', false), {
    qi: 12,
    grass: 1,
    flower: 0,
    core: 0,
    firstClear: false,
    rematch: false,
  })
  assert.deepEqual(resolveKillReward('Lord', false), {
    qi: 65,
    grass: 0,
    flower: 2,
    core: 1,
    firstClear: true,
    rematch: false,
  })
  assert.deepEqual(resolveKillReward('Lord', true), {
    qi: 12,
    grass: 1,
    flower: 0,
    core: 0,
    firstClear: false,
    rematch: true,
  })
})
