import {valid, type World} from '../core/world'

export interface SaveEnvelope {
  current: World
  previous?: World
  rev: number
  owner?: string
  updatedAt: number
}

export interface ReadResult {
  world?: World
  rev: number
  owner?: string
  recovered: boolean
  legacy: boolean
}

export interface WriteOptions {
  expectedRev: number
  writerId: string
  forceImport?: boolean
  claimOwner?: boolean
  now?: number
}

export type WriteResult =
  | {ok: true; envelope: SaveEnvelope; rev: number}
  | {ok: false; reason: 'invalid' | 'stale' | 'locked'; currentRev: number; currentOwner?: string; world?: World}

function cloneWorld(w: World): World {
  return JSON.parse(JSON.stringify(w)) as World
}

function inspectRaw(raw: unknown) {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : undefined
  const hasValidRev = Boolean(obj && typeof obj.rev === 'number' && Number.isSafeInteger(obj.rev) && obj.rev >= 0)
  const rev = hasValidRev ? (obj!.rev as number) : 0
  const owner = obj && typeof obj.owner === 'string' && obj.owner ? obj.owner : undefined
  const current = obj && valid(obj.current) ? (obj.current as World) : undefined
  const previous = obj && valid(obj.previous) ? (obj.previous as World) : undefined
  return {obj, hasValidRev, rev, owner, current, previous}
}

export function readEnvelope(raw: unknown): ReadResult {
  if (raw == null) {
    return {rev: 0, recovered: false, legacy: false}
  }
  const {obj, hasValidRev, rev, owner, current, previous} = inspectRaw(raw)
  if (!obj) {
    throw Error('Bản lưu không hợp lệ')
  }
  if (current) {
    return {world: cloneWorld(current), rev, owner, recovered: false, legacy: !hasValidRev}
  }
  if (previous) {
    return {world: cloneWorld(previous), rev, owner, recovered: true, legacy: !hasValidRev}
  }
  throw Error('Bản lưu không hợp lệ')
}

export function resolveWrite(raw: unknown, incoming: World, opts: WriteOptions): WriteResult {
  if (!valid(incoming)) {
    return {ok: false, reason: 'invalid', currentRev: 0}
  }
  const {rev: existingRev, owner: existingOwner, current: existingCurrent, previous: existingPrevious} = inspectRaw(raw)
  const hasExisting = Boolean(existingCurrent || existingPrevious)

  if (!opts.forceImport) {
    if (hasExisting && existingRev !== opts.expectedRev) {
      return {
        ok: false,
        reason: 'stale',
        currentRev: existingRev,
        currentOwner: existingOwner,
        world: existingCurrent ?? existingPrevious,
      }
    }
    if (!opts.claimOwner && existingOwner && existingOwner !== opts.writerId) {
      return {
        ok: false,
        reason: 'locked',
        currentRev: existingRev,
        currentOwner: existingOwner,
        world: existingCurrent ?? existingPrevious,
      }
    }
  }

  const nextRev = existingRev + 1
  const previous = existingCurrent ? cloneWorld(existingCurrent) : existingPrevious ? cloneWorld(existingPrevious) : undefined
  const envelope: SaveEnvelope = {
    current: cloneWorld(incoming),
    ...(previous ? {previous} : {}),
    rev: nextRev,
    owner: opts.writerId,
    updatedAt: opts.now ?? Date.now(),
  }
  return {ok: true, envelope, rev: nextRev}
}
