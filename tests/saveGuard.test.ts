import test from 'node:test'
import assert from 'node:assert/strict'
import {fresh} from '../src/core/world'
import {readEnvelope, resolveWrite} from '../src/platform/saveGuard'

test('readEnvelope đọc save v1 cũ không có rev/owner và đánh dấu legacy', () => {
  const old = fresh(1000)
  old.team = ['Linh']
  old.ticket = 0
  const res = readEnvelope({current: old})
  assert.equal(res.legacy, true)
  assert.equal(res.recovered, false)
  assert.equal(res.rev, 0)
  assert.equal(res.owner, undefined)
  assert.deepEqual(res.world?.team, ['Linh'])
  assert.equal(res.world?.ticket, 0)
})

test('readEnvelope khôi phục từ previous khi current bị hỏng', () => {
  const backup = fresh(1000)
  backup.team = ['Dao']
  backup.grass = 42
  const res = readEnvelope({current: {bad: true}, previous: backup, rev: 5, owner: 'tab-a'})
  assert.equal(res.recovered, true)
  assert.equal(res.legacy, false)
  assert.equal(res.rev, 5)
  assert.equal(res.owner, 'tab-a')
  assert.deepEqual(res.world?.team, ['Dao'])
  assert.equal(res.world?.grass, 42)
})

test('resolveWrite chặn tab cũ ghi đè khi rev lệch hoặc khác owner', () => {
  const wA = fresh(1000)
  wA.team = ['Linh']
  wA.ticket = 0
  const first = resolveWrite(undefined, wA, {expectedRev: 0, writerId: 'A', claimOwner: true, now: 2000})
  assert.equal(first.ok, true)
  if (!first.ok) return
  assert.equal(first.rev, 1)
  assert.equal(first.envelope.owner, 'A')

  // Tab B still holds stale expectedRev = 0 and empty team
  const staleB = fresh(1000)
  const blockedStale = resolveWrite(first.envelope, staleB, {expectedRev: 0, writerId: 'B', now: 2100})
  assert.equal(blockedStale.ok, false)
  if (!blockedStale.ok) {
    assert.equal(blockedStale.reason, 'stale')
    assert.equal(blockedStale.currentRev, 1)
    assert.deepEqual(blockedStale.world?.team, ['Linh'])
  }

  // Tab B with matching rev = 1 but different owner is still blocked on normal save
  const blockedOwner = resolveWrite(first.envelope, staleB, {expectedRev: 1, writerId: 'B', now: 2200})
  assert.equal(blockedOwner.ok, false)
  if (!blockedOwner.ok) assert.equal(blockedOwner.reason, 'locked')

  // After lock takeover with explicit claimOwner + up-to-date expectedRev, Tab B can claim safely
  const taken = resolveWrite(first.envelope, wA, {expectedRev: 1, writerId: 'B', claimOwner: true, now: 2300})
  assert.equal(taken.ok, true)
  if (taken.ok) {
    assert.equal(taken.rev, 2)
    assert.equal(taken.envelope.owner, 'B')
    assert.deepEqual(taken.envelope.previous?.team, ['Linh'])
  }
})

test('forceImport tăng rev, đổi owner và giữ lại bản sao previous hợp lệ', () => {
  const cur = fresh(1000)
  cur.team = ['Dao']
  cur.grass = 10
  const existing = resolveWrite(undefined, cur, {expectedRev: 0, writerId: 'A', claimOwner: true, now: 1000})
  assert.equal(existing.ok, true)
  if (!existing.ok) return

  const imported = fresh(2000)
  imported.team = ['Phong']
  imported.grass = 789
  imported.win = true
  imported.level = 1
  const res = resolveWrite(existing.envelope, imported, {
    expectedRev: 0,
    writerId: 'B',
    forceImport: true,
    now: 3000,
  })
  assert.equal(res.ok, true)
  if (res.ok) {
    assert.equal(res.rev, 2)
    assert.equal(res.envelope.owner, 'B')
    assert.equal(res.envelope.current.grass, 789)
    assert.equal(res.envelope.previous?.grass, 10)
  }
})

test('resolveWrite giữ backup previous hợp lệ khi current đã hỏng và từ chối dữ liệu nhập lỗi', () => {
  const backup = fresh(1000)
  backup.grass = 33
  const raw = {current: {corrupt: 1}, previous: backup, rev: 4, owner: 'A'}

  const bad = resolveWrite(raw, {...fresh(1000), grass: -5}, {expectedRev: 4, writerId: 'A'})
  assert.equal(bad.ok, false)
  if (!bad.ok) assert.equal(bad.reason, 'invalid')

  const ok = resolveWrite(raw, {...fresh(1000), grass: 50}, {expectedRev: 4, writerId: 'A', now: 2000})
  assert.equal(ok.ok, true)
  if (ok.ok) {
    assert.equal(ok.rev, 5)
    assert.equal(ok.envelope.previous?.grass, 33)
    assert.equal(ok.envelope.current.grass, 50)
  }
})
