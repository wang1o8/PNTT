import type {MonsterId} from '../Monster'
import type {World} from './world'

export interface KillReward {
  qi: number
  grass: number
  flower: number
  core: number
  firstClear: boolean
  rematch: boolean
}

export const NORMAL_REWARD: Readonly<KillReward> = {
  qi: 12,
  grass: 1,
  flower: 0,
  core: 0,
  firstClear: false,
  rematch: false,
}

export const BOSS_FIRST_REWARD: Readonly<KillReward> = {
  qi: 65,
  grass: 0,
  flower: 2,
  core: 1,
  firstClear: true,
  rematch: false,
}

export const BOSS_REMATCH_REWARD: Readonly<KillReward> = {
  qi: 12,
  grass: 1,
  flower: 0,
  core: 0,
  firstClear: false,
  rematch: true,
}

export function resolveKillReward(kind: MonsterId, alreadyWon: boolean): KillReward {
  if (kind === 'Lord') {
    return alreadyWon ? {...BOSS_REMATCH_REWARD} : {...BOSS_FIRST_REWARD}
  }
  return {...NORMAL_REWARD}
}

export function applyKillReward(w: World, kind: MonsterId): KillReward {
  const reward = resolveKillReward(kind, w.win)
  w.kills++
  w.qi += reward.qi
  w.grass += reward.grass
  w.flower += reward.flower
  w.core += reward.core
  if (reward.firstClear) {
    w.win = true
    w.wonAt = w.age
  }
  return reward
}

export function formatRewardParts(r: KillReward): string[] {
  const parts: string[] = []
  if (r.qi) parts.push(`+${r.qi} tu vi`)
  if (r.core) parts.push(`+${r.core} yêu hạch`)
  if (r.flower) parts.push(`+${r.flower} Vân hoa`)
  if (r.grass) parts.push(`+${r.grass} Linh thảo`)
  return parts
}

export function formatReward(r: KillReward): string {
  return formatRewardParts(r).join('　·　')
}
