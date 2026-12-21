import recipe from '../Recipe/TuLinh'
import {Character, type CharacterId} from '../Character'
import {Area, type AreaId} from '../Area'

export type Ally = Exclude<CharacterId, 'Van'>
export const allies: Ally[] = ['Dao', 'Linh', 'Phong']

export const fresh = (now = Date.now()) => ({
  version: 1,
  stamp: now,
  age: 0,
  area: 'Town' as AreaId,
  team: [] as Ally[],
  worker: '' as Ally | '',
  ticket: 1,
  win: false,
  farm: false,
  grass: 0,
  flower: 0,
  core: 0,
  pills: 0,
  qi: 0,
  level: 0,
  forge: 0,
  boost: 0,
  trip: 0,
  limit: 24,
  herbs: 0,
  kills: 0,
  npc: 0,
  task: false,
  mission: 0,
  wonAt: 0,
})

export type World = ReturnType<typeof fresh>

export interface AdvanceOptions {
  /** True when the player is actively fighting inside Forest (no menu/hidden tab). Suppresses background forest farm to avoid double counting. */
  liveForest?: boolean
}

export function isLiveForestCombat(area: AreaId, screen: string, hidden: boolean): boolean {
  return area === 'Forest' && !screen && !hidden
}

export function recruit(w: World, id: Ally) {
  if (w.team.includes(id)) return false
  if (id !== 'Dao') {
    if (!w.ticket) return false
    w.ticket--
  }
  w.team.push(id)
  return true
}

export function craft(w: World) {
  if (w.forge || w.grass < recipe.grass || w.flower < recipe.flower) return false
  w.grass -= recipe.grass
  w.flower -= recipe.flower
  w.forge = recipe.duration
  return true
}

export function transcend(w: World) {
  if (!w.pills || !w.core || w.qi < 100 || w.level) return false
  w.pills--
  w.core--
  w.qi -= 100
  w.level++
  return true
}

export function advance(w: World, seconds: number, options?: AdvanceOptions) {
  const t = Math.floor(seconds)
  if (t <= 0) return
  const periods = (len: number) => Math.floor((w.age + t) / len) - Math.floor(w.age / len)
  w.grass += periods(120)
  w.flower += periods(300)
  w.qi += periods(60)
  w.npc += periods(600)
  if (w.win && w.farm && !options?.liveForest) {
    w.grass += periods(20)
    w.flower += periods(50)
    w.qi += periods(15) * 2
  }
  if (w.worker) {
    const missions = Math.floor((w.trip + t) / 90)
    w.trip = (w.trip + t) % 90
    w.mission += missions
    w.flower += missions
    w.grass += missions * 2
  }
  if (w.forge) {
    w.forge = Math.max(0, w.forge - t)
    if (!w.forge) w.pills++
  }
  w.boost = Math.max(0, w.boost - t)
  w.age += t
}

export function resume(w: World, now = Date.now()) {
  const seconds = Math.min(w.limit * 3600, Math.max(0, Math.floor((now - w.stamp) / 1000)))
  advance(w, seconds, {liveForest: false})
  w.stamp = Math.max(now, w.stamp)
  return seconds
}

export function valid(v: any): v is World {
  return (
    v != null &&
    Object.entries(fresh()).every(
      ([k, o]) => typeof v[k] === typeof o && (typeof o !== 'number' || (Number.isSafeInteger(v[k]) && v[k] >= 0)),
    ) &&
    v.version === 1 &&
    Object.hasOwn(Area, v.area) &&
    [24, 48, 72].includes(v.limit) &&
    Array.isArray(v.team) &&
    v.team.every((x: Ally) => allies.includes(x)) &&
    new Set(v.team).size === v.team.length &&
    (!v.worker || v.team.includes(v.worker)) &&
    (!v.farm || v.win)
  )
}
