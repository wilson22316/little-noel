// 鳥瞰鏡頭（spec 17.1）：鏡頭繞著地面上的「注視點」轉，可以旋轉、縮放、平移
// 從人物視角升上去、飛回人物：在人物鏡頭（cameraRig.orbit()）和鳥瞰鏡頭之間平滑過渡，途中不能操作
// 這裡只管鏡頭；角色不能動、交通工具停下來、霧、陰影、視角由 index.js 照 amount（0 人物～1 鳥瞰）處理
import * as THREE from 'three'
import { cameraConfig } from '../../config/camera.js'
import { worldConfig } from '../../config/world.js'
import { groundHeight } from '../ground.js'
import { angleDifference } from '../player/playerController.js'

const DEGREES_TO_RADIANS = Math.PI / 180
const HALF = 0.5
const MIN_LOOK_DISTANCE = 1e-3 // 鏡頭和注視點近到這個距離（公尺）以內，改看視線方向
const FIT_SAMPLES = 48 // 算「整座島放進畫面」時，海岸線取幾個點
const FIT_ITERATIONS = 20 // 二分搜尋幾次（距離誤差不到 1 公分）

const ease = (t) => t * t * (3 - 2 * t) // 慢慢開始、慢慢停下
const clamp = (value, min, max) => Math.max(min, Math.min(max, value))

/** 「繞著注視點轉」的鏡頭：注視點、方位角（弧度，0 = 北、順時針）、俯仰角（弧度，負的是往下看）、距離（公尺） */
export function createOrbit() {
  return { target: new THREE.Vector3(), yaw: 0, pitch: 0, distance: 0 }
}

/**
 * 垂直視角（度）：直向畫面時加大，讓水平視角不小於 minHorizontalFov
 * @param {number} fov 垂直視角（度）
 * @param {number} minHorizontalFov 水平視角至少幾度
 * @param {number} aspect 畫面寬 ÷ 高
 */
export function fovForAspect(fov, minHorizontalFov, aspect) {
  const halfHorizontal = (minHorizontalFov / 2) * DEGREES_TO_RADIANS
  const fovForWidth = (2 * Math.atan(Math.tan(halfHorizontal) / aspect)) / DEGREES_TO_RADIANS
  return Math.max(fov, fovForWidth)
}

/** @param {THREE.PerspectiveCamera} camera */
export function createBirdsEye(camera) {
  let mode = 'off' // off：人物視角；rising：升上去；on：鳥瞰；returning：飛回人物
  let progress = 0 // rising／returning 的進度（0～1）
  let amount = 0 // 0 人物～1 鳥瞰（照 progress 平滑）
  const goal = createOrbit() // 操作要去的位置
  const current = createOrbit() // 平滑跟上 goal
  const blended = createOrbit() // 過渡途中：人物和鳥瞰之間
  const look = new THREE.Vector3()
  const aim = new THREE.Vector3()

  const settings = () => cameraConfig.birdsEye

  function copyOrbit(out, from) {
    out.target.copy(from.target)
    out.yaw = from.yaw
    out.pitch = from.pitch
    out.distance = from.distance
    return out
  }

  // 注視點放在地面上（海上當作海面）；俯角、距離、注視點離島中心都有上下限
  function clampGoal() {
    const b = settings()
    goal.pitch = clamp(goal.pitch, b.minPitch * DEGREES_TO_RADIANS, b.maxPitch * DEGREES_TO_RADIANS)
    goal.distance = clamp(goal.distance, b.minDistance, b.maxDistance)
    const r = Math.hypot(goal.target.x, goal.target.z)
    if (r > b.panLimit) {
      goal.target.x *= b.panLimit / r
      goal.target.z *= b.panLimit / r
    }
    goal.target.y = Math.max(worldConfig.seaLevel, groundHeight(goal.target.x, goal.target.z))
  }

  function setGoal({ x, z, yaw, pitch, distance }) {
    goal.target.set(x, 0, z)
    goal.yaw = yaw
    goal.pitch = pitch
    goal.distance = distance
    clampGoal()
  }

  /**
   * 一打開時整座島剛好放進畫面：用一個試算的鏡頭（往北看），找出海岸線剛好都在畫面裡的距離
   * 斜著看時靠近鏡頭的那一半比較大，所以注視點往鏡頭那邊（南）移一點，讓島在畫面上下置中
   * @param {number} aspect 畫面寬 ÷ 高
   * @param {number} fov 鳥瞰的垂直視角（度）
   * @returns {{ distance: number, offset: number, pitch: number }} offset：注視點從島中心往南幾公尺；pitch：俯角（弧度，直向畫面比較陡）
   */
  function fitIsland(aspect, fov) {
    const b = settings()
    const probe = new THREE.PerspectiveCamera(fov, aspect, camera.near, camera.far)
    const pitch = (aspect < 1 ? b.startPitchPortrait : b.startPitch) * DEGREES_TO_RADIANS
    const radius = worldConfig.islandRadius * b.fitMargin
    const edge = new THREE.Vector3()
    // 海岸線在畫面上的範圍（NDC）
    const extent = (distance, offset) => {
      probe.position.set(0, -Math.sin(pitch) * distance, offset + Math.cos(pitch) * distance)
      probe.lookAt(0, 0, offset)
      probe.updateMatrixWorld()
      const range = { x: 0, top: -Infinity, bottom: Infinity }
      for (let i = 0; i < FIT_SAMPLES; i++) {
        const a = (i / FIT_SAMPLES) * Math.PI * 2
        edge.set(Math.sin(a) * radius, 0, Math.cos(a) * radius).project(probe)
        range.x = Math.max(range.x, Math.abs(edge.x))
        range.top = Math.max(range.top, edge.y)
        range.bottom = Math.min(range.bottom, edge.y)
      }
      return range
    }
    // 某個距離下，讓島上下置中的注視點位置
    const centered = (distance) => {
      let low = 0
      let high = radius
      for (let i = 0; i < FIT_ITERATIONS; i++) {
        const middle = (low + high) / 2
        const r = extent(distance, middle)
        if (r.top + r.bottom > 0) high = middle // 島偏上：注視點不用再往南
        else low = middle
      }
      return low
    }
    const fits = (distance) => {
      const r = extent(distance, centered(distance))
      return r.x <= 1 && r.top <= 1 && r.bottom >= -1
    }
    let near = b.minDistance
    let far = b.maxDistance
    if (fits(far)) {
      for (let i = 0; i < FIT_ITERATIONS; i++) {
        const middle = (near + far) / 2
        if (fits(middle)) far = middle
        else near = middle
      }
    }
    return { distance: far, offset: centered(far), pitch }
  }

  /** 直接進到鳥瞰（一打開網站時），不播動畫：at = { x, z, yaw, pitch, distance } */
  function start(at) {
    setGoal(at)
    copyOrbit(current, goal)
    mode = 'on'
    progress = 1
    amount = 1
  }

  /**
   * 從人物視角升上去：注視點在角色腳下，方向和人物鏡頭一樣
   * @param {{ x: number, z: number }} player 角色的位置
   * @param {number} yaw 人物鏡頭的方位角
   */
  function enter(player, yaw) {
    if (mode === 'on' || mode === 'rising') return
    const b = settings()
    if (mode === 'returning') {
      progress = 1 - progress // 飛回去到一半又按鳥瞰：從目前的位置升回去，鳥瞰的位置不變
    } else {
      setGoal({ x: player.x, z: player.z, yaw, pitch: b.enterPitch * DEGREES_TO_RADIANS, distance: b.enterDistance })
      copyOrbit(current, goal)
      progress = 0
    }
    mode = 'rising'
  }

  /** 飛回人物（index.js 先把人物鏡頭的方位角對齊鳥瞰，只要往下飛、不用轉圈） */
  function leave() {
    if (mode === 'off' || mode === 'returning') return
    progress = mode === 'rising' ? 1 - progress : 0
    mode = 'returning'
  }

  /** 立刻回到人物視角（傳送時，在黑幕後面） */
  function exitNow() {
    mode = 'off'
    progress = 0
    amount = 0
  }

  /** 鏡頭飛到某個地點：注視點移過去，比 flyDistance 遠就拉近 */
  function flyTo(x, z) {
    if (mode !== 'on') return
    goal.target.set(x, 0, z)
    goal.distance = Math.min(goal.distance, settings().flyDistance)
    clampGoal()
  }

  /**
   * 鳥瞰中的操作（升降途中不能操作）
   * @param {object} input
   * @param {{ dx: number, dy: number }} input.look 拖曳旋轉（度）
   * @param {{ notches: number, scale: number }} input.zoom 滾輪格數（正的是拉遠）、捏合的距離倍數
   * @param {{ dx: number, dy: number }} input.pan 平移（像素）
   * @param {{ x: number, y: number }} input.keys WASD（x 右、y 前）
   * @param {number} dt
   * @param {number} viewHeight 畫面高度（像素）
   */
  function control({ look: drag, zoom, pan, keys }, dt, viewHeight) {
    if (mode !== 'on') return
    const b = settings()
    // 旋轉：抓著地面轉（往右拖，地面跟著往右轉）；往下拖更往下看
    goal.yaw -= drag.dx * DEGREES_TO_RADIANS
    goal.pitch -= drag.dy * DEGREES_TO_RADIANS
    goal.distance *= (1 + b.perNotch) ** zoom.notches * zoom.scale
    // 平移：抓著地面拖。一個像素在注視點那裡大約幾公尺；斜著看時，畫面的上下在地面上比較長
    const metersPerPixel = (2 * goal.distance * Math.tan((camera.fov / 2) * DEGREES_TO_RADIANS)) / Math.max(1, viewHeight)
    const tilt = Math.max(HALF, Math.sin(-goal.pitch))
    const keyStep = b.keyPanSpeed * goal.distance * dt
    const right = -pan.dx * metersPerPixel + keys.x * keyStep
    const forward = (pan.dy * metersPerPixel) / tilt + keys.y * keyStep
    // 前 = (sin yaw, -cos yaw)、右 = (cos yaw, sin yaw)
    goal.target.x += Math.cos(goal.yaw) * right + Math.sin(goal.yaw) * forward
    goal.target.z += Math.sin(goal.yaw) * right - Math.cos(goal.yaw) * forward
    clampGoal()
  }

  /**
   * 每一格：平滑跟上操作、推進升降的進度、擺鏡頭（人物視角時不動鏡頭）
   * @param {number} dt
   * @param {{ target: THREE.Vector3, yaw: number, pitch: number, distance: number }} person 這一格的人物鏡頭（cameraRig.orbit()）
   * @returns {number} amount：0 人物～1 鳥瞰
   */
  function update(dt, person) {
    const b = settings()
    if (mode === 'off') return (amount = 0)
    if (mode === 'rising' || mode === 'returning') {
      progress = Math.min(1, progress + dt / (mode === 'rising' ? b.risingSeconds : b.returnSeconds))
      amount = mode === 'rising' ? ease(progress) : 1 - ease(progress)
      if (progress >= 1) {
        if (mode === 'returning') {
          mode = 'off'
          return (amount = 0)
        }
        mode = 'on'
      }
    } else {
      amount = 1
    }

    const t = 1 - Math.exp(-b.smoothing * dt)
    current.target.lerp(goal.target, t)
    current.yaw += angleDifference(current.yaw, goal.yaw) * t
    current.pitch += (goal.pitch - current.pitch) * t
    current.distance += (goal.distance - current.distance) * t

    blended.target.lerpVectors(person.target, current.target, amount)
    blended.yaw = person.yaw + angleDifference(person.yaw, current.yaw) * amount
    blended.pitch = person.pitch + (current.pitch - person.pitch) * amount
    blended.distance = person.distance + (current.distance - person.distance) * amount

    look.set(Math.cos(blended.pitch) * Math.sin(blended.yaw), Math.sin(blended.pitch), -Math.cos(blended.pitch) * Math.cos(blended.yaw))
    camera.position.copy(blended.target).addScaledVector(look, -blended.distance)
    const floor = groundHeight(camera.position.x, camera.position.z) + b.groundClearance * amount
    if (camera.position.y < floor) camera.position.y = floor
    if (camera.position.distanceToSquared(blended.target) > MIN_LOOK_DISTANCE ** 2) camera.lookAt(blended.target)
    else camera.lookAt(aim.copy(camera.position).add(look))
    return amount
  }

  return {
    fitIsland,
    start,
    enter,
    leave,
    exitNow,
    flyTo,
    control,
    update,
    /** off／rising／on／returning */
    get mode() {
      return mode
    },
    /** 0 人物～1 鳥瞰 */
    get amount() {
      return amount
    },
    /** 鳥瞰鏡頭離注視點多遠（公尺） */
    get distance() {
      return current.distance
    },
    /** 鳥瞰鏡頭的方位角（弧度） */
    get yaw() {
      return current.yaw
    },
    /** 除錯用：操作要去的位置 */
    goal,
  }
}
