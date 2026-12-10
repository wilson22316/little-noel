// 3D 地名標籤（spec 17.3）：鳥瞰時，算出每個已經蓋好的地點在畫面上的位置，寫進 store 給介面畫（world 不碰 DOM）
// 鏡頭遠的時候只顯示大地點（places.js 的 major）；在鏡頭後面就不顯示；被地形擋住（例如雪山後面）變淡
import * as THREE from 'three'
import { cameraConfig } from '../../config/camera.js'
import { places } from '../../data/places.js'
import { groundHeight } from '../ground.js'
import { isBuilt, placePosition } from '../layout.js'

const HALF = 0.5
const PIXEL_STEP = 0.5 // 位置變動小於這個像素就不寫回 store（少觸發介面更新）

/**
 * @param {object} options
 * @param {THREE.PerspectiveCamera} options.camera
 * @param {HTMLCanvasElement} options.canvas
 * @param {{ labels: Array }} options.store world store：labels = [{ id, x, y（CSS 像素，標籤底部中間）, shown, opacity }]
 */
export function createPlaceLabels({ camera, canvas, store }) {
  let anchors = []
  let occlusionTimer = 0
  const point = new THREE.Vector3()
  const toCamera = new THREE.Vector3()

  /** 標籤的位置（地點上方）；地形、config 改了要重算 */
  function build() {
    const heights = cameraConfig.birdsEye.labels.heights
    anchors = places.filter(isBuilt).map((place) => {
      const p = placePosition(place)
      return { id: place.id, major: place.major === true, position: new THREE.Vector3(p.x, groundHeight(p.x, p.z) + heights[place.ring], p.z), occluded: false }
    })
    store.labels = anchors.map((a) => ({ id: a.id, x: 0, y: 0, shown: false, opacity: 1 }))
  }

  // 從標籤往鏡頭走，路上有地形比線高就是被擋住（只走到地形最高的高度為止）
  function isOccluded(anchor) {
    const l = cameraConfig.birdsEye.labels
    toCamera.copy(camera.position).sub(anchor.position)
    const total = toCamera.length()
    toCamera.divideScalar(total)
    const climb = toCamera.y > 0 ? (l.occlusionCeiling - anchor.position.y) / toCamera.y : Infinity
    const reach = Math.min(total, l.occlusionReach, Math.max(0, climb))
    for (let i = 1; i <= l.occlusionSteps; i++) {
      point.copy(anchor.position).addScaledVector(toCamera, (reach * i) / l.occlusionSteps)
      if (groundHeight(point.x, point.z) > point.y) return true
    }
    return false
  }

  /**
   * 每一格
   * @param {number} dt
   * @param {{ visible: boolean, distance: number }} state visible：鳥瞰中；distance：鳥瞰鏡頭離注視點多遠
   */
  function update(dt, { visible, distance }) {
    const labels = store.labels
    if (!visible) {
      for (const label of labels) if (label.shown) label.shown = false
      return
    }
    const l = cameraConfig.birdsEye.labels
    camera.updateMatrixWorld() // 這一格剛擺好鏡頭（lookAt 不會更新 matrixWorld 的旋轉），投影前要先更新
    occlusionTimer -= dt
    const checkOcclusion = occlusionTimer <= 0
    if (checkOcclusion) occlusionTimer = l.occlusionInterval
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    anchors.forEach((anchor, i) => {
      const label = labels[i]
      point.copy(anchor.position).project(camera)
      const inView = point.z < 1 && Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1
      const shown = inView && (anchor.major || distance <= l.minorMaxDistance)
      if (label.shown !== shown) label.shown = shown
      if (!shown) return
      const x = (point.x * HALF + HALF) * width
      const y = (-point.y * HALF + HALF) * height
      if (Math.abs(label.x - x) >= PIXEL_STEP) label.x = x
      if (Math.abs(label.y - y) >= PIXEL_STEP) label.y = y
      if (checkOcclusion) anchor.occluded = isOccluded(anchor)
      const opacity = anchor.occluded ? l.occludedOpacity : 1
      if (label.opacity !== opacity) label.opacity = opacity
    })
  }

  build()
  return { update, build }
}
