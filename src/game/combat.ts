import Phaser from 'phaser'
import {Monster, type MonsterId} from '../Monster'
import {Figure, burst, float, slash, bolt} from './art'
import {Skill} from '../Skill'
import {Weapon} from '../Weapon'
import {sound, chime} from './audio'
import {ui, w, notify, save, maxHP} from '../core/state'
import {applyKillReward} from '../core/rewards'
import {Area} from '../Area'

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export type Point = {x: number; y: number}

export function aim(a: Point, b: Point) {
  return Math.atan2(b.y - a.y, b.x - a.x)
}

export function move(a: Figure, angle: number, speed: number) {
  const region = Area[w.area]
  a.x = Phaser.Math.Clamp(a.x + Math.cos(angle) * speed, region.left, region.right)
  a.y = Phaser.Math.Clamp(a.y + Math.sin(angle) * speed, region.top, region.bottom)
  if (Math.abs(Math.cos(angle)) > 0.1) a.face = Math.sign(Math.cos(angle))
}

class Enemy extends Figure {
  hp: number
  stats
  dead = false
  attackIn = 1
  wind = 0
  target = {x: 0, y: 0}
  shock = false
  enraged = false
  leap = 0
  start = {x: 0, y: 0}
  constructor(s: Phaser.Scene, x: number, y: number, public kind: MonsterId) {
    const def = Monster[kind]
    super(s, x, y, def.row, kind === 'Lord' ? 182 : kind === 'Bat' ? 74 : 98)
    this.hp = def.hp
    this.stats = def
  }
}

type Shot = Point & {a: number; v: number; ttl: number; dmg: number; color: number; bad: boolean; wide: boolean}

export class Combat {
  foes: Enemy[] = []
  shots: Shot[] = []
  ink
  attackIn = 0
  dash = 0
  dir = 0
  time = 0
  wave = 0
  special = 0
  hold: Point | null = null
  lastOrder = -1

  constructor(public s: Phaser.Scene, public hero: Figure, public allies: Figure[]) {
    this.ink = s.add.graphics().setDepth(720)
    if (w.area === 'Forest') {
      this.foes = [new Enemy(s, 790, 290, 'Bat'), new Enemy(s, 888, 476, 'Wolf'), new Enemy(s, 1010, 340, 'Bat')]
      ui.goal = 'Diệt yêu thú để gọi Lang Vương'
    } else {
      ui.goal = w.area === 'Town' ? 'Gặp Đào Chi hoặc mở Chiêu mộ' : 'Luyện đan tại lò đồng'
    }
    ui.remaining = this.foes.length
  }

  nearest(p: Point) {
    return [...this.foes].filter((e) => !e.dead).sort((a, b) => dist(a, p) - dist(b, p))[0]
  }

  shoot(f: Figure, a: number, dmg: number, color: number, v: number, bad = false, wide = false) {
    f.attack = 0.2
    f.face = Math.cos(a) < 0 ? -1 : 1
    this.shots.push({x: f.x, y: f.y, a, v, ttl: 1.65, dmg, color, bad, wide})
  }

  strike(p: Point) {
    if (this.attackIn > 0) return
    const blade = Weapon.ThanhPhong
    const a = aim(this.hero, p)
    this.attackIn = blade.delay
    slash(this.s, this.hero.x, this.hero.y - 32, a, 0xbaece9, 52)
    this.shoot(this.hero, a, blade.damage + w.level * 8, 0xc1fff8, blade.speed)
    sound(530, 0.14, 110, 'triangle')
  }

  cast(i: number, p: Point) {
    const f = this.hero
    const k = Object.values(Skill)[i]
    const a = aim(f, p)
    if (!k || ui.cd[i] > 0) return
    if (ui.mp < k.cost) {
      notify('Chưa đủ linh lực')
      return
    }
    ui.cd[i] = k.cd
    ui.mp -= k.cost
    f.attack = 0.22
    f.face = Math.cos(a) < 0 ? -1 : 1
    burst(this.s, f.x, f.y - 35, k.color)
    const dmg = k.damage + 8 * w.level
    if (i === 0) {
      this.shoot(f, a, dmg, k.color, 750, false, true)
      slash(this.s, f.x, f.y - 35, a, k.color)
      sound(750, 0.25, 140, 'triangle')
    }
    if (i === 1) {
      bolt(this.s, p.x, p.y, k.color)
      sound(155, 0.42, 30, 'sawtooth')
      for (const e of [...this.foes]) {
        if (!e.dead && dist(e, p) < 142) this.hurt(e, dmg, k.color)
      }
    }
    if (i === 2) {
      for (let n = -5; n <= 5; n++) {
        this.shoot(f, a + n * 0.094, dmg, k.color, 590 + Math.abs(n) * 14)
      }
      sound(440, 0.48, 1340, 'triangle')
    }
    if (i === 3) {
      this.dash = 0.19
      this.dir = a
      f.inv = 0.42
      sound(290, 0.23, 51)
    }
  }

  hurt(e: Enemy, n: number, color: number) {
    if (e.dead || e.hp <= 0 || ui.screen) return
    e.hp -= n
    e.inv = 0.09
    burst(this.s, e.x, e.y - 40, color, 6)
    float(this.s, e.x, e.y - e.size * 0.78, '' + n)
    sound(125, 0.12, 35)
    if (e.hp > 0) return

    e.dead = true
    this.foes = this.foes.filter((o) => o !== e)
    e.remove()
    ui.remaining = this.foes.length

    const reward = applyKillReward(w, e.kind)
    if (e.kind === 'Lord') {
      ui.boss = 0
      ui.victory = reward
      this.shots = []
      ui.goal = 'Về động phủ luyện đan'
      ui.screen = 'victory'
      chime()
      void save()
    } else if (!this.foes.length) {
      const lord = new Enemy(this.s, 930, 365, 'Lord')
      this.foes.push(lord)
      ui.bossMax = ui.boss = lord.hp
      ui.remaining = 1
      ui.goal = 'Hạ Xích Giác Lang Vương'
      this.shots = []
      notify('Lang Vương xuất hiện · Space để né')
      sound(130, 0.9, 32, 'triangle')
    }
  }

  hit(n: number) {
    const f = this.hero
    if (f.inv > 0 || ui.screen) return
    ui.hp = Math.max(0, ui.hp - n)
    f.inv = 0.44
    burst(this.s, f.x, f.y - 34, 0xff6746)
    float(this.s, f.x, f.y - 95, '−' + n, '#ff9877')
    if (!ui.reduced) this.s.cameras.main.shake(105, 0.004)
    sound(110, 0.2, 32, 'triangle')
    if (!ui.hp) ui.screen = 'lost'
  }

  step(dt: number) {
    const h = this.hero
    const g = this.ink
    g.clear()
    this.time += dt
    this.attackIn -= dt
    this.special -= dt
    ui.cd = ui.cd.map((t) => Math.max(0, t - dt))
    ui.mp = Math.min(100, ui.mp + dt * (w.boost ? 10 : 8))
    if (this.dash > 0) {
      move(h, this.dir, dt * 842)
      this.dash -= dt
      g.fillStyle(0x80fff2, 0.28).fillCircle(h.x, h.y - 32, 26)
    }
    if (this.lastOrder !== ui.signal) {
      this.hold = {x: h.x, y: h.y}
      this.lastOrder = ui.signal
    }
    this.allies.forEach((a, i) => {
      const target = this.nearest(ui.order === 1 ? h : a)
      const back = {x: h.x - 65 - i * 32, y: h.y + 44 + i * 20}
      const goal = ui.order === 2 && this.hold ? this.hold : ui.order === 0 && target && dist(a, target) > 300 ? target : back
      const walk = dist(a, goal) > 46
      if (walk) move(a, aim(a, goal), dt * 181)
      if (target && ui.order !== 3 && a.attack <= 0 && dist(a, target) < 480) {
        const ult = ui.order === 4 && this.special <= 0
        this.shoot(a, aim(a, target), ult ? 92 : 12, 0xffade6, 430)
        a.attack = 1.28
        if (ult) {
          this.special = 9
          ui.order = 1
          notify('Đồng hành thi triển tuyệt kỹ')
        }
      }
      a.draw(this.time, walk, dt)
    })
    for (const e of this.foes) {
      if (e.dead) continue
      const lord = e.kind === 'Lord'
      const bat = e.kind === 'Bat'
      const low = lord && e.hp <= e.stats.hp / 2
      if (lord) ui.boss = e.hp
      if (low && !e.enraged) {
        e.enraged = true
        e.tint = 0xff9999
        notify('Cuồng nộ · Né vòng chấn động!')
      }
      e.attackIn -= dt
      let walk = false
      if (e.leap > 0) {
        e.leap = Math.max(0, e.leap - dt)
        e.x = Phaser.Math.Linear(e.start.x, e.target.x, 1 - e.leap / 0.21)
        e.y = Phaser.Math.Linear(e.start.y, e.target.y, 1 - e.leap / 0.21)
        if (!e.leap) {
          burst(this.s, e.x, e.y, 0xf88b47)
          if (dist(e, h) < (lord ? 109 : 74)) this.hit(e.stats.damage)
        }
      } else if (e.wind > 0) {
        e.wind -= dt
        const r = e.shock ? 195 : lord ? 109 : 74
        g.lineStyle(3, 0xff5336).fillStyle(0xf04123, 0.22)
        if (bat) g.lineBetween(e.x, e.y - 25, e.target.x, e.target.y - 25)
        else {
          g.fillCircle(e.target.x, e.target.y, r)
            .strokeCircle(e.target.x, e.target.y, r)
            .lineStyle(2, 0xffdf97)
            .strokeCircle(e.target.x, e.target.y, r * Math.max(0, Math.min(1, e.wind / 0.82)))
        }
        if (e.wind <= 0) {
          e.attack = 0.31
          e.attackIn = low ? 0.52 : 1.13
          if (bat) this.shoot(e, aim(e, e.target), e.stats.damage, 0xff674d, 239, true)
          else if (e.shock) {
            burst(this.s, e.x, e.y, 0xff5533, 32)
            if (dist(e, h) < r) this.hit(31)
          } else {
            e.start = {x: e.x, y: e.y}
            e.leap = 0.21
          }
        }
      } else if (dist(e, h) > e.stats.range) {
        walk = true
        move(e, aim(e, h), dt * e.stats.speed * (low ? 1.43 : 1))
      } else if (e.attackIn <= 0) {
        e.shock = low && ++this.wave % 2 === 1
        e.target = e.shock ? {x: e.x, y: e.y} : {x: h.x, y: h.y}
        e.wind = bat ? 0.55 : 0.86
        e.face = h.x > e.x ? 1 : -1
        sound(lord ? 92 : 182, 0.32, 245, 'triangle')
      }
      e.draw(this.time, walk, dt)
      if (!lord) {
        g.fillStyle(0x270e11, 0.8)
          .fillRect(e.x - 30, e.y - e.size - 4, 60, 6)
          .fillStyle(0xef6754)
          .fillRect(e.x - 30, e.y - e.size - 4, (60 * e.hp) / e.stats.hp, 5)
      }
    }
    for (const b of [...this.shots]) {
      if (ui.screen) break
      if (b.ttl <= 0) continue
      const dx = Math.cos(b.a)
      const dy = Math.sin(b.a)
      b.ttl -= dt
      b.x += dx * dt * b.v
      b.y += dy * dt * b.v
      g.lineStyle(b.bad ? 12 : 7, b.color, 0.56)
        .lineBetween(b.x, b.y - 34, b.x - dx * 34, b.y - dy * 34)
        .lineStyle(3, 0xffffff)
        .lineBetween(b.x, b.y - 34, b.x - dx * 27, b.y - dy * 27)
      if (b.wide) {
        g.lineStyle(7, b.color)
          .beginPath()
          .arc(b.x - dx * 46, b.y - 34 - dy * 46, 48, b.a - 1, b.a + 1)
          .strokePath()
      }
      if (b.bad) {
        if (dist(b, h) < 34) {
          this.hit(b.dmg)
          b.ttl = 0
        }
      } else {
        const e = this.nearest(b)
        if (e && dist(b, e) < (e.kind === 'Lord' ? 74 : 42) + (b.wide ? 27 : 0)) {
          b.ttl = 0
          this.hurt(e, b.dmg, b.color)
        }
      }
    }
    this.shots = this.shots.filter((b) => b.ttl > 0 && b.x > 0 && b.x < 1280 && b.y > 0 && b.y < 720)
  }
}
