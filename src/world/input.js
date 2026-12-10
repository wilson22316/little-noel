// 電腦與手機的操作輸入（spec 4.2）
// 鍵盤：移動、切換視角、互動；滑鼠拖曳：轉視角；滑鼠滾輪（觸控板捏合）：縮放
// 手機右半邊：一指拖曳轉視角、兩指捏合縮放
// 鳥瞰（spec 17.1）：左鍵／一指拖曳旋轉（整個畫面）、右鍵／兩指拖曳平移、滾輪／兩指捏合縮放
// 手機搖桿是 Vue 元件，數值透過 player store 傳進來
// 階段 7：點一下（按下到放開幾乎沒動、時間很短）記下位置給 index.js 做射線（spec 18.5）；Esc 從遊樂設施下來
import { inputConfig } from '../config/input.js'
import { rideConfig } from '../config/rides.js'

const TYPING_TAGS = ['INPUT', 'TEXTAREA', 'SELECT']
const PIXELS_PER_NOTCH = 100 // 一般滑鼠的滾輪滾一格約 100 像素
const PIXELS_PER_LINE = 16 // 有些瀏覽器的滾輪以「行」為單位（deltaMode 1）
const MOUSE_LEFT = 0
const MOUSE_RIGHT = 2
const HALF = 0.5
const MS_PER_SECOND = 1000

export function createInput({ canvas, onToggleView, onInteract, onToggleBirdsEye, onLeaveRide }) {
  const pressed = new Set()
  const look = { dx: 0, dy: 0 } // 這一格畫面累積的拖曳量（度）
  const zoom = { notches: 0, scale: 1 } // 這一格畫面累積的縮放：滾輪格數（正的是拉遠）、捏合的距離倍數
  const pan = { dx: 0, dy: 0 } // 這一格畫面累積的平移（鳥瞰，像素）
  const drags = new Map() // pointerId → 上一次的位置、靈敏度、是不是手指、是不是平移（右鍵）、只用來判斷點一下（手機左半邊）、起點、按下的時間、最遠移動多少
  let tap = null // 這一格畫面之前最後一次點一下的位置 { x, y }（CSS 像素）
  let gestureScale = 1 // Safari 觸控板捏合（gesture 事件）上一次的倍數
  const touchIds = new Set() // 螢幕上的手指（整個畫面，包括搖桿那半邊）
  let birdsEye = false // 鳥瞰中：拖曳的意思不同（見最上面）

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
    if (isBound('interact', event.code)) {
      if (!event.repeat) onInteract()
      return
    }
    if (isBound('birdsEye', event.code)) {
      if (!event.repeat) onToggleBirdsEye()
      return
    }
    if (isBound('leaveRide', event.code)) {
      if (!event.repeat) onLeaveRide()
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
    let panning = false
    let tapOnly = false
    if (event.pointerType === 'mouse') {
      if (event.button === MOUSE_RIGHT && birdsEye) panning = true
      else if (event.button !== MOUSE_LEFT) return
      sensitivity = inputConfig.mouseSensitivity
    } else {
      // 手機：右半邊拖曳才是轉視角（左下是搖桿）；鳥瞰時沒有搖桿，整個畫面都可以
      // 左半邊（搖桿以外的地方）只用來判斷點一下，拖曳不轉視角
      tapOnly = !birdsEye && event.clientX < window.innerWidth * inputConfig.touchLookStart
      sensitivity = inputConfig.touchSensitivity
    }
    drags.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
      sensitivity,
      touch: event.pointerType !== 'mouse',
      panning,
      tapOnly,
      startX: event.clientX,
      startY: event.clientY,
      startTime: performance.now(),
      moved: 0,
    })
    canvas.setPointerCapture(event.pointerId)
    // 第二根手指放下去：兩指操作，放開時都不算點一下
    const fingers = [...drags.values()].filter((drag) => drag.touch && !drag.tapOnly)
    if (fingers.length >= 2) for (const drag of fingers) drag.pinched = true
  }

  // 右鍵拖曳是鳥瞰的平移：畫面上不要跳出右鍵選單
  function onContextMenu(event) {
    event.preventDefault()
  }

  // 右半邊有兩根手指：回傳那兩根的拖曳紀錄
  function fingerPair() {
    const fingers = [...drags.values()].filter((drag) => drag.touch && !drag.tapOnly)
    return fingers.length >= 2 ? fingers.slice(0, 2) : null
  }

  function onPointerMove(event) {
    const drag = drags.get(event.pointerId)
    if (!drag) return
    drag.moved = Math.max(drag.moved, Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY))
    if (drag.tapOnly) return
    const pair = fingerPair()
    if (pair?.includes(drag)) {
      // 兩指捏合：只縮放、不轉視角（手指張開＝拉近）；鳥瞰時兩指一起移動也是平移（兩指中點移動的量）
      const before = Math.hypot(pair[0].x - pair[1].x, pair[0].y - pair[1].y)
      const moveX = event.clientX - drag.x
      const moveY = event.clientY - drag.y
      drag.x = event.clientX
      drag.y = event.clientY
      const after = Math.hypot(pair[0].x - pair[1].x, pair[0].y - pair[1].y)
      if (before > 0 && after > 0) zoom.scale *= before / after
      if (birdsEye) {
        pan.dx += moveX * HALF
        pan.dy += moveY * HALF
      }
      return
    }
    if (drag.panning) {
      pan.dx += event.clientX - drag.x
      pan.dy += event.clientY - drag.y
      drag.x = event.clientX
      drag.y = event.clientY
      return
    }
    look.dx += (event.clientX - drag.x) * drag.sensitivity
    look.dy += (event.clientY - drag.y) * drag.sensitivity
    drag.x = event.clientX
    drag.y = event.clientY
  }

  // 放開：幾乎沒動、時間很短、不是平移（右鍵）也不是兩指操作，就是點一下
  function onPointerUp(event) {
    const drag = drags.get(event.pointerId)
    drags.delete(event.pointerId)
    if (!drag || event.type !== 'pointerup' || drag.panning || drag.pinched) return
    const c = rideConfig.clicks
    if (drag.moved <= c.tapMove && performance.now() - drag.startTime <= c.tapSeconds * MS_PER_SECOND) tap = { x: event.clientX, y: event.clientY }
  }

  // 滾輪往下＝拉遠；觸控板捏合會送出帶 ctrlKey 的 wheel，要擋掉，不然整頁會放大縮小
  function onWheel(event) {
    event.preventDefault()
    let pixels = event.deltaY
    if (event.deltaMode === WheelEvent.DOM_DELTA_LINE) pixels *= PIXELS_PER_LINE
    else if (event.deltaMode === WheelEvent.DOM_DELTA_PAGE) pixels *= window.innerHeight
    zoom.notches += (pixels / PIXELS_PER_NOTCH) * (event.ctrlKey ? inputConfig.trackpadPinchBoost : 1)
  }

  function onTouchDown(event) {
    if (event.pointerType === 'touch') touchIds.add(event.pointerId)
  }

  function onTouchUp(event) {
    touchIds.delete(event.pointerId)
  }

  // Safari 的觸控板捏合用 gesture 事件（不是 wheel）
  // iOS 觸控螢幕的雙指捏合也會送 gesture 事件，但已經用 pointer 事件算過了：有手指在螢幕上時只擋掉整頁縮放
  function onGestureStart(event) {
    event.preventDefault()
    gestureScale = 1
  }

  function onGestureChange(event) {
    event.preventDefault()
    if (touchIds.size === 0) zoom.scale *= gestureScale / event.scale
    gestureScale = event.scale
  }

  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', onBlur)
  window.addEventListener('pointerdown', onTouchDown, { capture: true })
  window.addEventListener('pointerup', onTouchUp, { capture: true })
  window.addEventListener('pointercancel', onTouchUp, { capture: true })
  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointerup', onPointerUp)
  canvas.addEventListener('pointercancel', onPointerUp)
  canvas.addEventListener('wheel', onWheel, { passive: false })
  canvas.addEventListener('contextmenu', onContextMenu)
  canvas.addEventListener('gesturestart', onGestureStart)
  canvas.addEventListener('gesturechange', onGestureChange)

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
    /** 取出這一格畫面累積的縮放並歸零：{ notches（滾輪格數）, scale（捏合倍數） } */
    takeZoom() {
      const result = { notches: zoom.notches, scale: zoom.scale }
      zoom.notches = 0
      zoom.scale = 1
      return result
    },
    /** 取出最後一次點一下的位置（CSS 像素 { x, y }，沒有是 null）並清掉 */
    takeTap() {
      const result = tap
      tap = null
      return result
    },
    /** 取出這一格畫面累積的平移（鳥瞰，像素：往右、往下拖是正的）並歸零 */
    takePan() {
      const result = { dx: pan.dx, dy: pan.dy }
      pan.dx = 0
      pan.dy = 0
      return result
    },
    /** 進出鳥瞰：拖曳的意思跟著換（正在拖的手指、滑鼠放掉重來，才不會換到一半） */
    setBirdsEye(value) {
      if (value === birdsEye) return
      birdsEye = value
      drags.clear()
    },
    /** 是否正在拖曳轉視角 */
    get dragging() {
      return [...drags.values()].some((drag) => !drag.tapOnly)
    },
  }
}
