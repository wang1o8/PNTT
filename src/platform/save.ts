import {get, update} from 'idb-keyval'
import {readEnvelope, resolveWrite, type ReadResult, type WriteOptions, type WriteResult} from './saveGuard'
import type {World} from '../core/world'

const key = 'van-hanh-v1'

export async function loadEnvelope(): Promise<ReadResult> {
  const data = await get(key)
  return readEnvelope(data)
}

export async function persistGuarded(w: World, opts: WriteOptions): Promise<WriteResult> {
  let result: WriteResult = {ok: false, reason: 'invalid', currentRev: 0}
  await update(key, (raw) => {
    result = resolveWrite(raw, w, opts)
    return result.ok ? result.envelope : raw
  })
  return result
}
