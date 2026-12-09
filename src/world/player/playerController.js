// 玩家移動（spec 4.3、4.4）：走路、自動奔跑、手機推到底跑、碰撞；室內只走不跑
// 不依賴角色外觀；外觀只從這裡拿速度去擺手腳
import * as THREE from 'three'
import { movementConfig } from '../../config/movement.js'
import { groundHeight } from '../ground.js'

const DEGREES_TO_RADIANS = Math.PI / 180

/** 角度差換到 -π～π（走最短的方向轉） */
export function angleDifference(from, to) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from))
}

export function createPlayerController({ collision }) {
  const position = new THREE.Vector3()
  let heading = 0 // 面向的方位角（弧度，0 = 北、順時針）
  let speed = 0 // 目前速度（公尺/秒）
  let runTimer = 0 // 朝同一方向連續移動了多久（秒）
  let running = false
  const reference = { x: 0, z: 0, valid: false } // 「同一方向」的參考方向
  const lastDirection = { x: 0, z: -1 } // 放開按鍵後沿這個方向減速停下

  // 腳下的高度：地形，或站在石階、室內地板上時取地板的高度
  function heightAt(x, z) {
    return Math.max(groundHeight(x, z), collision.floorHeight(x, z))
  }

  /** 直接放到某個位置（起點、傳送） */
  function placeAt(x, z, headingRadians) {
    position.set(x, heightAt(x, z), z)
    heading = headingRadians
    speed = 0
    runTimer = 0
    running = false
    reference.valid = false
  }

  /**
   * 每一格畫面更新
   * @param {number} dt 秒
   * @param {object} move
   * @param {{ x: number, z: number } | null} move.direction 想走的方向（世界座標，長度 1）；沒有輸入時為 null
   * @param {'keys' | 'stick'} move.source 來自鍵盤或手機搖桿
   * @param {number} move.amount 搖桿推多遠（0～1）
   * @param {boolean} move.autoRun 設定裡的「自動奔跑」
   * @param {boolean} move.indoors 在室內（只走不跑）
   */
  function update(dt, { direction, source, amount, autoRun, indoors }) {
    const m = movementConfig
    let targetSpeed = 0

    if (direction) {
      trackDirection(dt, direction)
      runTimer += dt
      // 手機：推到底立刻跑；電腦：開著自動奔跑、朝同一方向走夠久才跑
      running = !indoors && (source === 'stick' ? amount >= m.stickRunThreshold : autoRun && runTimer >= m.autoRunDelay)
      targetSpeed = running ? m.runSpeed : m.walkSpeed
      lastDirection.x = direction.x
      lastDirection.z = direction.z
    } else {
      // 停下：下次起步重新從走路開始
      reference.valid = false
      runTimer = 0
      running = false
    }

    speed = approach(speed, targetSpeed, accelerationFor(targetSpeed) * dt)

    if (speed > 0) {
      // 走得遠（例如畫面卡頓）時分成幾小步，每步都推開碰撞，才不會穿過薄牆
      const steps = Math.ceil((speed * dt) / m.maxStepLength)
      for (let i = 0; i < steps; i++) {
        position.x += (lastDirection.x * speed * dt) / steps
        position.z += (lastDirection.z * speed * dt) / steps
        collision.resolve(position, m.collisionRadius)
      }
    }
    position.y = heightAt(position.x, position.z)

    if (direction) {
      const targetHeading = Math.atan2(direction.x, -direction.z)
      const diff = angleDifference(heading, targetHeading)
      const maxTurn = m.turnSpeed * dt
      heading += Math.max(-maxTurn, Math.min(maxTurn, diff))
    }
  }

  // 大幅轉向就重新計時；緩慢轉彎時參考方向跟著轉，不算大幅轉向
  function trackDirection(dt, direction) {
    if (!reference.valid) {
      reference.x = direction.x
      reference.z = direction.z
      reference.valid = true
      runTimer = 0
      return
    }
    const dot = Math.max(-1, Math.min(1, reference.x * direction.x + reference.z * direction.z))
    if (Math.acos(dot) > movementConfig.turnResetAngle * DEGREES_TO_RADIANS) {
      reference.x = direction.x
      reference.z = direction.z
      runTimer = 0
      return
    }
    const follow = 1 - Math.exp(-movementConfig.directionFollowRate * dt)
    reference.x += (direction.x - reference.x) * follow
    reference.z += (direction.z - reference.z) * follow
    const length = Math.hypot(reference.x, reference.z)
    reference.x /= length
    reference.z /= length
  }

  // 起步、停下、走跑之間各自的加速度
  function accelerationFor(targetSpeed) {
    const m = movementConfig
    if (targetSpeed === 0) return Math.max(speed, m.walkSpeed) / m.stopTime
    if (speed < m.walkSpeed && targetSpeed >= m.walkSpeed) return m.walkSpeed / m.startTime
    return (m.runSpeed - m.walkSpeed) / m.runAccelTime
  }

  return {
    position,
    placeAt,
    update,
    heightAt,
    get heading() {
      return heading
    },
    set heading(value) {
      heading = value
    },
    get speed() {
      return speed
    },
    /** 0 = 走路、1 = 全速跑步（給外觀擺手腳用） */
    get runAmount() {
      const m = movementConfig
      return Math.max(0, Math.min(1, (speed - m.walkSpeed) / (m.runSpeed - m.walkSpeed)))
    },
    get running() {
      return running
    },
  }
}

function approach(value, target, maxStep) {
  if (value < target) return Math.min(target, value + maxStep)
  return Math.max(target, value - maxStep)
}
