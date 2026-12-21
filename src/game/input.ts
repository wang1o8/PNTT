import Phaser from 'phaser'
import {ui} from '../core/state'

const KEYS = ['W', 'A', 'S', 'D', 'Q', 'E', 'R', 'SPACE', 'F'] as const
type KeyName = (typeof KEYS)[number]

export class FieldInput {
  private keys: Record<KeyName, Phaser.Input.Keyboard.Key>
  private canvasDown = false
  private onDown: (e: PointerEvent) => void
  private onUp: () => void
  private onBlur: () => void

  constructor(private scene: Phaser.Scene) {
    const kb = scene.input.keyboard!
    this.keys = Object.fromEntries(
      KEYS.map((k) => [k, kb.addKey(Phaser.Input.Keyboard.KeyCodes[k], false)]),
    ) as Record<KeyName, Phaser.Input.Keyboard.Key>

    const canvas = scene.game.canvas
    this.onDown = (e: PointerEvent) => {
      if (e.button === 0 && e.target === canvas && !ui.screen && ui.started) {
        this.canvasDown = true
      }
    }
    this.onUp = () => {
      this.canvasDown = false
    }
    this.onBlur = () => {
      this.reset()
    }

    canvas.addEventListener('pointerdown', this.onDown)
    window.addEventListener('pointerup', this.onUp)
    window.addEventListener('pointercancel', this.onUp)
    window.addEventListener('blur', this.onBlur)

    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      canvas.removeEventListener('pointerdown', this.onDown)
      window.removeEventListener('pointerup', this.onUp)
      window.removeEventListener('pointercancel', this.onUp)
      window.removeEventListener('blur', this.onBlur)
    })
  }

  reset() {
    this.canvasDown = false
    this.scene.input.keyboard?.resetKeys()
  }

  axis() {
    return {
      x: Number(this.keys.D.isDown) - Number(this.keys.A.isDown),
      y: Number(this.keys.S.isDown) - Number(this.keys.W.isDown),
    }
  }

  justPressed(k: KeyName) {
    return Phaser.Input.Keyboard.JustDown(this.keys[k])
  }

  attackHeld() {
    return this.canvasDown && this.scene.input.activePointer.leftButtonDown()
  }
}
