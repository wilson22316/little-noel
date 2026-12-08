// 電腦與手機的操作輸入（spec 4.2）
// 鍵盤：移動、切換視角；滑鼠拖曳：轉視角；手機右半邊拖曳：轉視角
// 手機搖桿是 Vue 元件，數值透過 player store 傳進來
import { inputConfig } from '../config/input.js'

const TYPING_TAGS = ['INPUT', 'TEXTAREA', 'SELECT']

export function createInput({ canvas, onToggleView }) {
  const pressed = new Set()
  const look = { dx: 0, dy: 0 } // 這一格畫面累積的拖曳量（度）
  const drags = new Map() // pointerId → 上一次的位置與靈敏度

  function isBound(action, code) {
    return inputConfig.keys[action].includes(code)
  }

  function onKeyDown(event) {
    if (TYPING_TAGS.includes(event.target?.tagName)) return
    if (event.target?.closest?.('dialog')) return // 地圖、設定等彈窗打開時，按鍵不移動角色
    if (isBound('toggleView', event.code)) {
      if (!event.repeat) onToggleView()
      return
    }
    pressed.add(event.code)
  }

  function onKeyUp(event) {
    pressed.delete(event.code)
  }

  // 視窗失去焦點時放開所有按鍵，避免角色一直走
  function onBlur() {
    pressed.clear()
  }

  function onPointerDown(event) {
    let sensitivity
    if (event.pointerType === 'mouse') {
      if (event.button !== 0) return
      sensitivity = inputConfig.mouseSensitivity
    } else {
      // 手機：右半邊拖曳才是轉視角（左下是搖桿）
      if (event.clientX < window.innerWidth * inputConfig.touchLookStart) return
      sensitivity = inputConfig.touchSensitivity
    }
    drags.set(event.pointerId, { x: event.clientX, y: event.clientY, sensitivity })
    canvas.setPointerCapture(event.pointerId)
  }

  function onPointerMove(event) {
    const drag = drags.get(event.pointerId)
    if (!drag) return
    look.dx += (event.clientX - drag.x) * drag.sensitivity
    look.dy += (event.clientY - drag.y) * drag.sensitivity
    drag.x = event.clientX
    drag.y = event.clientY
  }

  function onPointerUp(event) {
    drags.delete(event.pointerId)
  }

  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', onBlur)
  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointerup', onPointerUp)
  canvas.addEventListener('pointercancel', onPointerUp)

  return {
    /** 鍵盤的移動方向：x 右、y 前，長度 0 或 1 */
    keyboardVector() {
      const has = (action) => inputConfig.keys[action].some((code) => pressed.has(code))
      const x = (has('right') ? 1 : 0) - (has('left') ? 1 : 0)
      const y = (has('forward') ? 1 : 0) - (has('backward') ? 1 : 0)
      const length = Math.hypot(x, y)
      return length > 0 ? { x: x / length, y: y / length } : { x: 0, y: 0 }
    },
    /** 取出這一格畫面累積的拖曳量（度）並歸零 */
    takeLook() {
      const result = { dx: look.dx, dy: look.dy }
      look.dx = 0
      look.dy = 0
      return result
    },
    /** 是否正在拖曳轉視角 */
    get dragging() {
      return drags.size > 0
    },
  }
}
