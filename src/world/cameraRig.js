// 鏡頭（spec 4.1）：第三人稱跟在角色後方、可旋轉；第一人稱在角色眼睛的位置
import * as THREE from 'three'
import { cameraConfig } from '../config/camera.js'
import { groundHeight } from './ground.js'
import { angleDifference } from './player/playerController.js'

const DEGREES_TO_RADIANS = Math.PI / 180

export function createCameraRig(camera) {
  let view = 'third'
  let yaw = 0 // 鏡頭看的方位角（弧度，0 = 北、順時針）
  let pitch = cameraConfig.thirdPerson.pitch * DEGREES_TO_RADIANS // 俯仰角（弧度，正的是往上看）
  const lookDirection = new THREE.Vector3()
  const target = new THREE.Vector3()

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
   * 每一格畫面更新鏡頭位置
   * @param {number} dt 秒
   * @param {{ position: THREE.Vector3, heading: number }} player
   * @param {{ followAmount: number }} options followAmount：0～1，越大越快轉到角色後方（拖曳中給 0）
   */
  function update(dt, player, { followAmount }) {
    const third = cameraConfig.thirdPerson
    if (view === 'third' && followAmount > 0 && third.followRate > 0) {
      const t = 1 - Math.exp(-third.followRate * followAmount * dt)
      yaw += angleDifference(yaw, player.heading) * t
    }

    lookDirection.set(Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), -Math.cos(pitch) * Math.cos(yaw))

    if (view === 'third') {
      target.copy(player.position)
      target.y += third.targetHeight
      camera.position.copy(target).addScaledVector(lookDirection, -third.distance)
      const floor = groundHeight(camera.position.x, camera.position.z) + third.groundClearance
      if (camera.position.y < floor) camera.position.y = floor
      camera.lookAt(target)
    } else {
      camera.position.copy(player.position)
      camera.position.y += cameraConfig.firstPerson.eyeHeight
      target.copy(camera.position).add(lookDirection)
      camera.lookAt(target)
    }
  }

  return {
    setView,
    rotate,
    update,
    get view() {
      return view
    },
    get yaw() {
      return yaw
    },
    set yaw(value) {
      yaw = value
    },
  }
}
