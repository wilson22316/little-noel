// 鏡頭（spec 4.1）：第三人稱跟在角色後方、可旋轉、可縮放；第一人稱在角色眼睛的位置
// 室內不能穿牆（spec 7）：update() 的 limit 會告訴鏡頭最多能離角色多遠
import * as THREE from 'three'
import { cameraConfig } from '../config/camera.js'
import { groundHeight } from './ground.js'
import { angleDifference } from './player/playerController.js'

const DEGREES_TO_RADIANS = Math.PI / 180
const MIN_LOOK_DISTANCE = 1e-3 // 鏡頭和 target 近到這個距離（公尺）以內，lookAt(target) 就算不出方向

export function createCameraRig(camera) {
  let view = 'third'
  let yaw = 0 // 鏡頭看的方位角（弧度，0 = 北、順時針）
  let pitch = cameraConfig.thirdPerson.pitch * DEGREES_TO_RADIANS // 俯仰角（弧度，正的是往上看）
  let zoomTarget = cameraConfig.thirdPerson.distance // 玩家用滾輪、雙指選的距離
  let zoomDistance = zoomTarget // 平滑跟上 zoomTarget 的距離
  let distance = zoomTarget // 實際距離：被牆擋住時比較近
  let extra = 0 // 駕駛交通工具時多拉遠的距離（平滑跟上）
  let height = cameraConfig.thirdPerson.targetHeight // 看向角色腳底以上多高（平滑跟上；駕駛時比較高）
  const lookDirection = new THREE.Vector3()
  const back = new THREE.Vector3() // 從角色指向鏡頭的方向
  const target = new THREE.Vector3()
  const aim = new THREE.Vector3() // 鏡頭貼在角色身上時，改看這個點（鏡頭位置＋視線方向）

  function limits() {
    const v = view === 'third' ? cameraConfig.thirdPerson : cameraConfig.firstPerson
    return { min: v.minPitch * DEGREES_TO_RADIANS, max: v.maxPitch * DEGREES_TO_RADIANS }
  }

  /** 切換第一／第三人稱，俯仰角回到該視角的預設 */
  function setView(next) {
    if (next === view) return
    view = next
    pitch = view === 'third' ? cameraConfig.thirdPerson.pitch * DEGREES_TO_RADIANS : 0
  }

  /** 拖曳轉視角：往右拖看右邊、往上拖看上面（度） */
  function rotate(dxDegrees, dyDegrees) {
    yaw += dxDegrees * DEGREES_TO_RADIANS
    const { min, max } = limits()
    pitch = Math.max(min, Math.min(max, pitch - dyDegrees * DEGREES_TO_RADIANS))
  }

  /**
   * 縮放（只有第三人稱）：notches 是滾輪格數（正的是拉遠），scale 是距離再乘上的倍數（雙指捏合）
   */
  function zoom(notches, scale) {
    if (view !== 'third') return
    const z = cameraConfig.thirdPerson.zoom
    zoomTarget = Math.max(z.min, Math.min(z.max, zoomTarget * (1 + z.perNotch) ** notches * scale))
  }

  /**
   * 每一格畫面更新鏡頭位置
   * @param {number} dt 秒
   * @param {{ position: THREE.Vector3, heading: number }} player
   * @param {object} options
   * @param {number} options.followAmount 0～1，越大越快轉到角色後方（拖曳中給 0）
   * @param {(target: THREE.Vector3, direction: THREE.Vector3, distance: number) => number} [options.limit]
   *   從 target 往 direction 最多能退多遠（室內的牆）
   * @param {number} [options.extraDistance] 第三人稱再拉遠多少（駕駛交通工具時）
   * @param {number} [options.targetHeight] 第三人稱看向腳底以上多高（沒給就用 config）
   * @param {number} [options.pitchOffset] 第一人稱的俯仰角再加多少（弧度；搭雲霄飛車時跟著軌道的坡度，spec 18.3）
   */
  function update(dt, player, { followAmount, limit, extraDistance = 0, targetHeight, pitchOffset = 0 }) {
    const third = cameraConfig.thirdPerson
    if (view === 'third' && followAmount > 0 && third.followRate > 0) {
      const t = 1 - Math.exp(-third.followRate * followAmount * dt)
      yaw += angleDifference(yaw, player.heading) * t
    }

    const lookPitch = view === 'third' ? pitch : pitch + pitchOffset
    lookDirection.set(Math.cos(lookPitch) * Math.sin(yaw), Math.sin(lookPitch), -Math.cos(lookPitch) * Math.cos(yaw))

    if (view === 'third') {
      const smooth = 1 - Math.exp(-third.zoom.smoothing * dt)
      zoomDistance += (zoomTarget - zoomDistance) * smooth
      extra += (extraDistance - extra) * smooth
      height += ((targetHeight ?? third.targetHeight) - height) * smooth
      target.copy(player.position)
      target.y += height
      back.copy(lookDirection).negate()
      // 被擋住時立刻拉近（不穿牆）；不再被擋住時慢慢退回去
      const wanted = zoomDistance + extra
      const allowed = limit ? limit(target, back, wanted) : wanted
      distance = allowed <= distance ? allowed : distance + (allowed - distance) * (1 - Math.exp(-third.wallRecoverRate * dt))
      camera.position.copy(target).addScaledVector(back, distance)
      const floor = groundHeight(camera.position.x, camera.position.z) + third.groundClearance
      if (camera.position.y < floor) camera.position.y = floor
      // 在門口被牆擋到貼在 target 上時，lookAt(target) 會固定看向北方；改看視線方向，畫面才會照玩家轉的方向
      if (camera.position.distanceToSquared(target) > MIN_LOOK_DISTANCE ** 2) camera.lookAt(target)
      else camera.lookAt(aim.copy(camera.position).add(lookDirection))
    } else {
      camera.position.copy(player.position)
      camera.position.y += cameraConfig.firstPerson.eyeHeight
      target.copy(camera.position).add(lookDirection)
      camera.lookAt(target)
    }
  }

  /**
   * 這一格人物視角的鏡頭，寫成「繞著注視點轉」的樣子（鳥瞰的升上去、飛回來用；update() 之後呼叫）
   * 第三人稱：注視點是角色身上看的那一點，照鏡頭實際的位置算（貼地、被牆擋住都算進去）；第一人稱：注視點在眼睛、距離 0
   * @param {{ target: THREE.Vector3, yaw: number, pitch: number, distance: number }} out
   */
  function orbit(out) {
    out.yaw = yaw
    out.pitch = pitch
    out.distance = 0
    if (view !== 'third') {
      out.target.copy(camera.position)
      return out
    }
    out.target.copy(target)
    aim.copy(target).sub(camera.position)
    const length = aim.length()
    if (length > MIN_LOOK_DISTANCE) {
      out.distance = length
      out.pitch = Math.asin(aim.y / length)
      out.yaw = Math.atan2(aim.x, -aim.z)
    }
    return out
  }

  return {
    setView,
    rotate,
    zoom,
    update,
    orbit,
    get view() {
      return view
    },
    get yaw() {
      return yaw
    },
    set yaw(value) {
      yaw = value
    },
    /** 俯仰角（弧度，正的是往上看）；搭遊樂設施時歸零（spec 18.1） */
    set pitch(value) {
      pitch = value
    },
    /** 第三人稱時鏡頭離角色多遠（公尺） */
    get distance() {
      return distance
    },
  }
}
