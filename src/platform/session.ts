import type {World} from '../core/world'
import {loadEnvelope, persistGuarded} from './save'

type SessionMessage =
  | {type: 'saved'; writerId: string; rev: number}
  | {type: 'imported'; writerId: string; rev: number}
  | {type: 'released'; writerId: string}

type ConflictHandler = (message: string) => void

export type StartSessionResult =
  | {ok: true; hasSave: boolean; world?: World; recovered: boolean; rev: number}
  | {ok: false; reason: 'locked' | 'stale'; message: string}

const LOCK_NAME = 'van-hanh-writer-v1'
const CHANNEL_NAME = 'van-hanh-save-v1'

function makeWriterId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'w-' + Date.now() + '-' + Math.random().toString(36).slice(2)
}

export class SaveSession {
  readonly writerId = makeWriterId()
  rev = 0
  active = false
  conflict = false
  importing = false

  private releaseHeldLock: (() => void) | null = null
  private channel: BroadcastChannel | null = null
  private writeQueue: Promise<unknown> = Promise.resolve()
  private onConflict: ConflictHandler = () => {}

  constructor() {
    if (typeof BroadcastChannel !== 'undefined') {
      this.channel = new BroadcastChannel(CHANNEL_NAME)
      this.channel.addEventListener('message', (ev: MessageEvent<SessionMessage>) => {
        const msg = ev.data
        if (!msg || msg.writerId === this.writerId) return
        if (msg.type === 'imported') {
          this.markConflict('Một tab khác vừa nhập bản lưu mới. Đã khóa lưu để tránh ghi đè.')
        } else if (msg.type === 'saved' && this.active && msg.rev > this.rev) {
          this.markConflict('Phát hiện tiến trình mới hơn từ tab khác. Đã tạm dừng lưu để bảo vệ dữ liệu.')
        }
      })
    }
  }

  setConflictHandler(handler: ConflictHandler) {
    this.onConflict = handler
  }

  private markConflict(message: string) {
    if (this.importing) return
    this.conflict = true
    this.active = false
    this.releaseLock()
    this.onConflict(message)
  }

  private broadcast(msg: SessionMessage) {
    try {
      this.channel?.postMessage(msg)
    } catch {}
  }

  private async acquireLock(): Promise<boolean> {
    if (this.releaseHeldLock) return true
    if (typeof navigator === 'undefined' || !('locks' in navigator) || !navigator.locks?.request) {
      return true
    }
    return new Promise<boolean>((resolve) => {
      let settled = false
      navigator.locks
        .request(LOCK_NAME, {mode: 'exclusive', ifAvailable: true}, async (lock) => {
          if (!lock) {
            if (!settled) {
              settled = true
              resolve(false)
            }
            return
          }
          let done!: () => void
          const held = new Promise<void>((r) => {
            done = r
          })
          this.releaseHeldLock = () => {
            this.releaseHeldLock = null
            done()
          }
          if (!settled) {
            settled = true
            resolve(true)
          }
          await held
        })
        .catch(() => {
          if (!settled) {
            settled = true
            resolve(true)
          }
        })
    })
  }

  releaseLock() {
    if (this.releaseHeldLock) {
      this.releaseHeldLock()
      this.broadcast({type: 'released', writerId: this.writerId})
    }
    this.active = false
  }

  async inspect() {
    const loaded = await loadEnvelope()
    this.rev = loaded.rev
    return loaded
  }

  async begin(makeFresh: () => World): Promise<StartSessionResult> {
    const gotLock = await this.acquireLock()
    if (!gotLock) {
      const message = 'Tiến trình đang mở ở tab khác. Hãy đóng tab kia rồi bấm Mở lại an toàn để không ghi đè dữ liệu.'
      this.markConflict(message)
      return {ok: false, reason: 'locked', message}
    }

    // Re-read the latest committed save AFTER acquiring the lock, before any catchup or write.
    const loaded = await loadEnvelope()
    this.rev = loaded.rev
    this.conflict = false
    const targetWorld = loaded.world ?? makeFresh()

    const claim = await persistGuarded(targetWorld, {
      expectedRev: this.rev,
      writerId: this.writerId,
      claimOwner: true,
    })

    if (!claim.ok) {
      const message = 'Phát hiện bản lưu vừa thay đổi ở tab khác. Hãy mở lại an toàn để tải tiến trình mới nhất.'
      this.markConflict(message)
      return {ok: false, reason: 'stale', message}
    }

    this.rev = claim.rev
    this.active = true
    this.broadcast({type: 'saved', writerId: this.writerId, rev: claim.rev})
    return {
      ok: true,
      hasSave: Boolean(loaded.world),
      world: targetWorld,
      recovered: loaded.recovered,
      rev: claim.rev,
    }
  }

  enqueueSave(w: World): Promise<boolean> {
    if (!this.active || this.conflict || this.importing) {
      return Promise.resolve(false)
    }
    const snapshot = JSON.parse(JSON.stringify(w)) as World
    const task = this.writeQueue
      .catch(() => undefined)
      .then(async () => {
        if (!this.active || this.conflict || this.importing) return false
        const res = await persistGuarded(snapshot, {
          expectedRev: this.rev,
          writerId: this.writerId,
        })
        if (res.ok) {
          this.rev = res.rev
          this.broadcast({type: 'saved', writerId: this.writerId, rev: res.rev})
          return true
        }
        if (res.reason === 'stale' || res.reason === 'locked') {
          this.markConflict('Phát hiện bản lưu mới hơn từ tab khác. Đã dừng tự động lưu để bảo vệ tiến trình.')
          return false
        }
        throw Error('Dữ liệu không hợp lệ')
      })
    this.writeQueue = task
    return task
  }

  async importWorld(w: World): Promise<void> {
    this.importing = true
    this.active = false
    try {
      await this.writeQueue.catch(() => undefined)
      const res = await persistGuarded(w, {
        expectedRev: this.rev,
        writerId: this.writerId,
        forceImport: true,
      })
      if (!res.ok) {
        throw Error('Bản lưu nhập vào không hợp lệ')
      }
      this.rev = res.rev
      this.broadcast({type: 'imported', writerId: this.writerId, rev: res.rev})
      this.releaseLock()
    } catch (err) {
      this.importing = false
      throw err
    }
  }
}

export const saveSession = new SaveSession()
