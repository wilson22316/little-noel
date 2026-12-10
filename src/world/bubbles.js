// 頭上的對話框（roadmap 階段 7、spec 18.5：路人的聖誕問候）：world 每格把 3D 位置投影到畫面，寫進 store，Vue 畫成 HTML
// 同標籤的做法（birdsEye/labels.js）：world 只寫畫面座標，不碰 DOM
import * as THREE from 'three'

const HALF = 0.5
const MOVE_EPSILON = 0.5 // 位置變動不到半個像素就不重寫 store

/**
 * @param {object} options
 * @param {THREE.Camera} options.camera
 * @param {HTMLCanvasElement} options.canvas
 * @param {object} options.store stores.world（寫 bubbles）
 */
export function createBubbles({ camera, canvas, store }) {
  const active = new Map() // key → { id, text, position(out), left（剩幾秒） }
  const point = new THREE.Vector3()
  let nextId = 0

  return {
    /**
     * 顯示一個對話框；同一個 key 已經有的話換掉
     * @param {string} key 誰說的（例如 'townsfolk:3'）
     * @param {string} text
     * @param {(out: THREE.Vector3) => THREE.Vector3} position 每格寫入對話框底部的世界座標
     * @param {number} seconds 顯示幾秒
     */
    show(key, text, position, seconds) {
      nextId += 1
      active.set(key, { id: nextId, text, position, left: seconds })
    },
    /** 全部收掉（路人重建時） */
    clear() {
      active.clear()
    },
    update(dt) {
      const width = canvas.clientWidth
      const height = canvas.clientHeight
      const next = []
      if (active.size) camera.updateMatrixWorld() // 這一格剛擺好鏡頭，投影前要先更新（同 labels.js）
      for (const [key, bubble] of active) {
        bubble.left -= dt
        if (bubble.left <= 0) {
          active.delete(key)
          continue
        }
        bubble.position(point).project(camera)
        if (point.z > 1 || point.z < -1) continue // 在鏡頭後面或太遠：這一格不畫
        next.push({ id: bubble.id, text: bubble.text, x: (point.x * HALF + HALF) * width, y: (-point.y * HALF + HALF) * height })
      }
      const old = store.bubbles
      const same =
        old.length === next.length &&
        next.every((b, i) => old[i].id === b.id && Math.abs(old[i].x - b.x) < MOVE_EPSILON && Math.abs(old[i].y - b.y) < MOVE_EPSILON)
      if (!same) store.bubbles = next
    },
  }
}
