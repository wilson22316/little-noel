// 傳送動畫（spec 5）：淡入時在落點演出，玩家落地後才交還操作
// - 完整版：聖誕老人坐雪橇從落點上方飛過，禮物袋從雪橇上掉下來；短版：沒有雪橇，袋子直接從落點上方掉下來
// - 袋子落地彈一下、抖一抖，袋口打開，玩家跳出來落到落點，袋口噴出彩紙和雪花，袋子縮小消失
// - 第三人稱：完整版的鏡頭站在落點後方，跟著雪橇、袋子、玩家轉；短版用平常的鏡頭
// - 第一人稱：從袋子裡往上看、袋口打開後跳出來（完整版略過前面的飛行，在袋子裡看不到）
// - 途中切換視角：照開始時的視角演完，最後接到目前的視角
// 這裡只控制外觀模組的位置、旋轉、縮放和鏡頭；雪橇、袋子之後可以整個換成 Blender 模型，這裡不用改
// 介面：createArrival({ scene, camera, heightAt }) →
//   { start({ mode, firstPerson, spot }) → Promise（玩家落地或中止時完成）, update(dt, options), skip(), locked, active }
import * as THREE from 'three'
import { cameraConfig } from '../../config/camera.js'
import { teleportConfig } from '../../config/teleport.js'
import { createConfetti } from './confetti.js'
import { createGiftBagModel } from './giftBagModel.js'
import { createSleighModel } from './sleighModel.js'

const HALF = 0.5
const TAU = Math.PI * 2
const PARABOLA_PEAK = 4 // 4u(1-u) 在 u = 0.5 時是 1：拋物線的高度乘上這個
const UP = new THREE.Vector3(0, 1, 0)

/**
 * @param {object} options
 * @param {THREE.Scene} options.scene
 * @param {THREE.PerspectiveCamera} options.camera
 * @param {(x: number, z: number) => number} options.heightAt 腳下的高度（地形或地板）
 */
export function createArrival({ scene, camera, heightAt }) {
  let show = null // 正在演的這一場

  const rigPosition = new THREE.Vector3()
  const rigQuaternion = new THREE.Quaternion()
  const shotPosition = new THREE.Vector3()
  const shotQuaternion = new THREE.Quaternion()
  const target = new THREE.Vector3()
  const lookMatrix = new THREE.Matrix4()
  const euler = new THREE.Euler(0, 0, 0, 'YXZ')
  const localLook = new THREE.Quaternion()

  /**
   * 開始演出（畫面全黑時呼叫，接著淡入）
   * @param {object} options
   * @param {'full' | 'short'} options.mode 完整版／短版
   * @param {boolean} options.firstPerson 開始時是不是第一人稱
   * @param {{ x: number, y: number, z: number, heading: number }} options.spot 玩家的落點（heading 是方位角，弧度）
   */
  function start({ mode, firstPerson, spot }) {
    end()
    const t = teleportConfig
    const full = mode === 'full'
    const forward = new THREE.Vector3(Math.sin(spot.heading), 0, -Math.cos(spot.heading))
    const right = new THREE.Vector3(Math.cos(spot.heading), 0, Math.sin(spot.heading))
    const bagSpot = new THREE.Vector3(spot.x, 0, spot.z).addScaledVector(forward, -t.drop.behind) // 玩家從袋子往前跳到落點
    bagSpot.y = heightAt(bagSpot.x, bagSpot.z)

    const bag = createGiftBagModel()
    bag.object.rotation.order = 'YXZ'
    bag.object.rotation.y = Math.PI - spot.heading // 外觀面向 +Z，轉到玩家面向的方向（抖動時才是左右晃）
    bag.object.visible = false
    const confetti = createConfetti()
    scene.add(bag.object, confetti.object)

    // 袋子從哪裡掉下來：完整版是雪橇飛到落點正上方時袋子的位置
    let sleigh = null
    const dropFrom = bagSpot.clone()
    if (full) {
      sleigh = createSleighModel()
      sleigh.object.rotation.order = 'YXZ'
      sleigh.object.rotation.y = Math.atan2(right.x, right.z) // 外觀面向 +Z，轉到往右飛
      scene.add(sleigh.object)
      placeSleigh(sleigh, bagSpot, right, 0)
      dropFrom.copy(sleigh.cargo).applyMatrix4(sleigh.object.matrixWorld)
    } else {
      dropFrom.y += t.drop.shortHeight
    }

    // 時間軸（秒，從淡入開始算）
    const fallTime = Math.sqrt((2 * (dropFrom.y - bagSpot.y)) / t.drop.gravity)
    const drop = full ? t.flight.approach / t.flight.speed : t.drop.shortDelay
    const land = drop + fallTime
    const settle = land + t.bounce.seconds // 彈一下後第二次落地
    const shake = settle + t.settleSeconds
    const pop = shake + t.shake.seconds[full ? 'full' : 'short']
    const hop = pop + t.pop.openSeconds
    const landed = hop + t.pop.hopSeconds
    const fp = t.camera.firstPerson
    const blendSeconds = firstPerson ? fp.blendSeconds : t.camera.blendSeconds

    // 第三人稱完整版的鏡頭位置：落點後方
    const shot = t.camera.shot
    const shotFrom = new THREE.Vector3(spot.x, 0, spot.z).addScaledVector(forward, -shot.distance)
    shotFrom.y = heightAt(shotFrom.x, shotFrom.z) + shot.height

    show = {
      full,
      firstPerson,
      spot,
      right,
      bagSpot,
      dropFrom,
      fallTime,
      startScale: full ? t.bag.inSleigh : 1,
      shotFrom,
      aim: new THREE.Vector3(),
      aimReady: false,
      bag,
      sleigh,
      confetti,
      times: { drop, land, settle, shake, pop, hop, landed, blend: landed - blendSeconds },
      // 第一人稱完整版：在袋子裡看不到前面的飛行，從快要掉下來時開始
      clock: firstPerson && full ? Math.max(0, drop - fp.lead) : 0,
      burst: false,
      released: false,
      resolve: null,
    }
    return new Promise((resolve) => (show.resolve = resolve))
  }

  /**
   * 每一格（在 cameraRig.update 之後呼叫：鏡頭從平常的位置接過來）
   * @param {number} dt 秒
   * @param {object} options
   * @param {THREE.Object3D} options.playerObject 玩家外觀的 object（跳出來時移動它、顯示或隱藏）
   * @param {boolean} options.firstPerson 目前是不是第一人稱
   */
  function update(dt, { playerObject, firstPerson }) {
    if (!show) return
    const s = show
    s.clock += dt
    const k = s.clock
    updateSleigh(s, k)
    updateBag(s, k)
    updatePlayer(s, k, playerObject, firstPerson)
    updateCamera(s, k, dt, playerObject)
    if (!s.burst && k >= s.times.hop) {
      s.burst = true
      const mouth = s.bagSpot.clone()
      mouth.y += s.bag ? s.bag.mouthHeight : 0
      s.confetti.burst(mouth, s.bagSpot.y)
    }
    const flying = s.confetti.update(dt)
    if (!s.released && k >= s.times.landed) {
      s.released = true // 落地：交還操作（彩紙還會再飛一下）
      s.resolve()
    }
    if (s.released && !flying && !s.bag && !s.sleigh) end()
  }

  function updateSleigh(s, k) {
    if (!s.sleigh) return
    const f = teleportConfig.flight
    const distance = -f.approach + f.speed * k
    if (distance > f.exit) {
      scene.remove(s.sleigh.object)
      s.sleigh.dispose()
      s.sleigh = null
      return
    }
    placeSleigh(s.sleigh, s.bagSpot, s.right, distance)
    s.sleigh.update(k)
  }

  function updateBag(s, k) {
    const bag = s.bag
    if (!bag) return
    const t = teleportConfig
    const T = s.times
    const o = bag.object
    o.rotation.x = 0
    o.rotation.z = 0

    if (k < T.drop) {
      // 還放在雪橇上（短版：在落點上方等著掉下來，只有第一人稱在袋子裡時畫出來）
      o.visible = s.sleigh !== null || s.firstPerson
      if (s.sleigh) o.position.copy(s.sleigh.cargo).applyMatrix4(s.sleigh.object.matrixWorld)
      else o.position.copy(s.dropFrom)
      o.scale.setScalar(s.startScale)
      o.updateMatrixWorld()
      return
    }
    o.visible = true

    if (k < T.land) {
      // 往下掉：越掉越快、拉長、左右晃，水平慢慢移到落點正上方，大小變回原本的
      const time = k - T.drop
      const u = time / s.fallTime
      o.position.lerpVectors(s.dropFrom, s.bagSpot, 1 - (1 - u) * (1 - u))
      o.position.y = s.dropFrom.y - HALF * t.drop.gravity * time * time
      const size = s.startScale + (1 - s.startScale) * u
      const stretch = 1 + t.drop.stretch * u
      o.scale.set(size / Math.sqrt(stretch), size * stretch, size / Math.sqrt(stretch))
      o.rotation.z = Math.sin(time * t.drop.tumbleSpeed) * t.drop.tumble * (1 - u)
      o.updateMatrixWorld()
      return
    }

    // 落地彈一下；每次落地都壓扁再回彈
    const b = t.bounce
    o.position.copy(s.bagSpot)
    if (k < T.settle) {
      const u = (k - T.land) / b.seconds
      o.position.y += PARABOLA_PEAK * b.height * u * (1 - u)
    }
    let squash = spring(k - T.land, b.squash)
    if (k >= T.settle) squash += spring(k - T.settle, b.secondSquash)

    // 抖動（玩家在裡面動）：越抖越大，一邊鼓起來
    let bulge = 0
    if (k >= T.shake && k < T.pop) {
      const time = k - T.shake
      const ramp = time / (T.pop - T.shake)
      const phase = TAU * t.shake.frequency * time
      o.rotation.z = Math.sin(phase) * t.shake.angle * ramp
      o.rotation.x = Math.sin(phase * t.shake.cross.frequency) * t.shake.angle * t.shake.cross.amount * ramp
      bulge = Math.abs(Math.sin(phase)) * t.shake.pulse * ramp
    }

    // 袋口打開；玩家跳出來後縮小消失
    if (k >= T.pop) bag.setOpen(easeOut((k - T.pop) / t.pop.openSeconds))
    const shrinkFrom = T.hop + t.pop.shrinkDelay
    const size = k > shrinkFrom ? 1 - (k - shrinkFrom) / t.pop.shrinkSeconds : 1
    if (size <= 0) {
      scene.remove(o)
      bag.dispose()
      s.bag = null
      return
    }
    const height = 1 - squash
    const width = (size * (1 + bulge)) / Math.sqrt(height) // 壓扁時往旁邊鼓（體積差不多不變）
    o.scale.set(width, size * height, width)
    o.updateMatrixWorld()
  }

  // 玩家：跳出來之前躲在袋子裡（不畫），跳出來後沿拋物線落到落點
  function updatePlayer(s, k, playerObject, firstPerson) {
    const T = s.times
    if (k >= T.landed) return // 落地後由平常的流程擺放
    if (k < T.hop) {
      playerObject.visible = false
      return
    }
    hopPoint(s, (k - T.hop) / teleportConfig.pop.hopSeconds, playerObject.position)
    // 第一人稱不畫自己。途中切成第一人稱：短版（用平常的鏡頭）馬上不畫；
    // 完整版等鏡頭開始接回平常的位置（blend）才不畫，鏡頭才不會穿過自己的身體
    const switchedToFirst = firstPerson && (!s.full || k >= T.blend)
    playerObject.visible = !s.firstPerson && !switchedToFirst
  }

  function hopPoint(s, u, out) {
    const p = teleportConfig.pop
    const amount = Math.min(1, u)
    const from = s.bagSpot.y - p.crouch
    const to = s.spot.y
    const arc = PARABOLA_PEAK * (p.hopHeight + p.crouch * HALF) * amount * (1 - amount)
    out.set(
      s.bagSpot.x + (s.spot.x - s.bagSpot.x) * amount,
      from + (to - from) * amount + arc,
      s.bagSpot.z + (s.spot.z - s.bagSpot.z) * amount,
    )
    return out
  }

  function updateCamera(s, k, dt, playerObject) {
    const T = s.times
    if (k >= T.landed) return
    if (!s.firstPerson && !s.full) return // 第三人稱短版：用平常的鏡頭
    rigPosition.copy(camera.position) // cameraRig 這一格剛算好的位置：最後要接回這裡
    rigQuaternion.copy(camera.quaternion)
    if (s.firstPerson) firstPersonShot(s, k)
    else thirdPersonShot(s, k, dt, playerObject)
    const w = THREE.MathUtils.smoothstep(k, T.blend, T.landed)
    camera.position.lerpVectors(shotPosition, rigPosition, w)
    camera.quaternion.slerpQuaternions(shotQuaternion, rigQuaternion, w)
  }

  // 第三人稱完整版：站在落點後方，看著雪橇上的袋子 → 掉下來的袋子 → 跳出來的玩家
  function thirdPersonShot(s, k, dt, playerObject) {
    const shot = teleportConfig.camera.shot
    if (k < s.times.hop && s.bag) {
      target.copy(s.bag.object.position)
      target.y += s.bag.mouthHeight * s.bag.object.scale.y * HALF
    } else {
      target.copy(playerObject.position)
      target.y += cameraConfig.thirdPerson.targetHeight
    }
    if (s.aimReady) s.aim.lerp(target, 1 - Math.exp(-shot.followRate * dt))
    else s.aim.copy(target)
    s.aimReady = true
    shotPosition.copy(s.shotFrom)
    lookMatrix.lookAt(shotPosition, s.aim, UP)
    shotQuaternion.setFromRotationMatrix(lookMatrix)
  }

  // 第一人稱：在袋子裡往上看（跟著袋子晃）；跳出來時視線轉回水平，眼睛跟著跳
  function firstPersonShot(s, k) {
    const fp = teleportConfig.camera.firstPerson
    const lookUp = THREE.MathUtils.degToRad(fp.lookUp)
    if (k < s.times.hop && s.bag) {
      const o = s.bag.object
      shotPosition.set(0, fp.eyeInBag, 0)
      o.localToWorld(shotPosition)
      localLook.setFromEuler(euler.set(lookUp, Math.PI, 0)) // 袋子的正面是 +Z，鏡頭預設看 -Z
      shotQuaternion.setFromEuler(euler.set(o.rotation.x, o.rotation.y, o.rotation.z)).multiply(localLook)
      return
    }
    const time = k - s.times.hop
    hopPoint(s, time / teleportConfig.pop.hopSeconds, shotPosition)
    shotPosition.y += cameraConfig.firstPerson.eyeHeight
    const level = THREE.MathUtils.smoothstep(time, 0, fp.levelSeconds)
    shotQuaternion.setFromEuler(euler.set(lookUp * (1 - level), -s.spot.heading, 0))
  }

  /** 結束演出、收掉模型（中止時也會讓 start 的 Promise 完成） */
  function end() {
    if (!show) return
    const s = show
    show = null
    if (s.sleigh) {
      scene.remove(s.sleigh.object)
      s.sleigh.dispose()
    }
    if (s.bag) {
      scene.remove(s.bag.object)
      s.bag.dispose()
    }
    scene.remove(s.confetti.object)
    s.confetti.dispose()
    if (!s.released) s.resolve()
  }

  return {
    start,
    update,
    /** 中止演出（傳送途中又選了別的地點） */
    skip: end,
    /** 玩家還不能動（還沒落地） */
    get locked() {
      return show !== null && !show.released
    },
    /** 還在演（落地後彩紙還會飛一下） */
    get active() {
      return show !== null
    },
  }
}

// 雪橇沿著 right 方向飛：distance 是離落點多遠（負的是還沒到），中間低、兩端高
function placeSleigh(sleigh, center, right, distance) {
  const f = teleportConfig.flight
  const side = distance < 0 ? f.approach : f.exit
  const u = distance / side
  const o = sleigh.object
  o.position.copy(center).addScaledVector(right, distance)
  o.position.y = center.y + f.altitude + f.swoop * u * u
  o.rotation.x = -Math.atan((2 * f.swoop * distance) / (side * side)) // 往上飛時車頭朝上
  o.updateMatrixWorld()
}

// 落地壓扁後回彈：會衰減的彈簧
function spring(time, amount) {
  const b = teleportConfig.bounce
  return amount * Math.exp(-b.damping * time) * Math.cos(b.wobble * time)
}

function easeOut(u) {
  const v = 1 - Math.min(1, Math.max(0, u))
  return 1 - v * v
}
