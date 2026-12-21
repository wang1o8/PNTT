import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh, recruit, craft, transcend, advance, valid} from '../src/core/world'

test('chiêu mộ Đào Chi miễn phí và chiêu mộ Thiên Cơ Các tốn 1 tín vật', () => {
  const w1 = fresh(1000)
  assert.equal(recruit(w1, 'Dao'), true)
  assert.deepEqual(w1.team, ['Dao'])
  assert.equal(w1.ticket, 1)
  // Không chiêu mộ trùng
  assert.equal(recruit(w1, 'Dao'), false)

  const w2 = fresh(1000)
  assert.equal(recruit(w2, 'Linh'), true)
  assert.deepEqual(w2.team, ['Linh'])
  assert.equal(w2.ticket, 0)
  // Hết tín vật không thể chiêu mộ Phong
  assert.equal(recruit(w2, 'Phong'), false)
  // Vẫn có thể kết duyên Đào Chi miễn phí
  assert.equal(recruit(w2, 'Dao'), true)
  assert.deepEqual(w2.team, ['Linh', 'Dao'])
})

test('chưa thắng boss thì không cộng sản lượng auto farm và bản lưu farm=true không hợp lệ', () => {
  const w = fresh(1000)
  w.farm = true
  assert.equal(valid(w), false)
  advance(w, 60)
  // Chỉ cộng tài nguyên nền (1 qi/60s), không cộng farm (2 qi/15s)
  assert.equal(w.qi, 1)
  assert.equal(w.grass, 0)

  w.win = true
  assert.equal(valid(w), true)
  advance(w, 60)
  // 1 qi nền + 8 qi farm = 9 qi thêm -> tổng 10 qi
  assert.equal(w.qi, 10)
  // 1 grass nền (tại 120s) + 3 grass farm = 4 grass
  assert.equal(w.grass, 4)
})

test('luyện đan và đột phá Trúc Cơ trừ nguyên liệu và thưởng đúng một lần', () => {
  const w = fresh(1000)
  // Thiếu nguyên liệu
  assert.equal(craft(w), false)

  w.grass = 2
  w.flower = 1
  assert.equal(craft(w), true)
  assert.equal(w.grass, 0)
  assert.equal(w.flower, 0)
  assert.equal(w.forge, 12)
  // Đang luyện không thể bắt đầu mẻ thứ hai
  w.grass = 10
  w.flower = 10
  assert.equal(craft(w), false)

  advance(w, 12)
  assert.equal(w.forge, 0)
  assert.equal(w.pills, 1)

  // Chưa đủ yêu hạch hoặc tu vi
  assert.equal(transcend(w), false)
  w.core = 1
  w.qi = 99
  assert.equal(transcend(w), false)

  // Đủ điều kiện đột phá
  w.qi = 120
  assert.equal(transcend(w), true)
  assert.equal(w.level, 1)
  assert.equal(w.pills, 0)
  assert.equal(w.core, 0)
  assert.equal(w.qi, 20)

  // Đột phá lần hai bị chặn
  w.pills = 5
  w.core = 5
  w.qi = 500
  assert.equal(transcend(w), false)
  assert.equal(w.level, 1)
})

test('valid từ chối dữ liệu hỏng, âm, NaN, sai khu vực, sai limit, hoặc worker ngoài đội', () => {
  const ok = fresh(1000)
  assert.equal(valid(ok), true)

  assert.equal(valid(null), false)
  assert.equal(valid({}), false)
  assert.equal(valid({...ok, version: 2}), false)
  assert.equal(valid({...ok, area: 'Unknown'}), false)
  assert.equal(valid({...ok, limit: 12}), false)
  assert.equal(valid({...ok, grass: -1}), false)
  assert.equal(valid({...ok, qi: 1.5}), false)
  assert.equal(valid({...ok, qi: Number.NaN}), false)
  assert.equal(valid({...ok, team: ['Dao', 'Dao']}), false)
  assert.equal(valid({...ok, worker: 'Dao'}), false)
  assert.equal(valid({...ok, team: ['Dao'], worker: 'Dao'}), true)
})
