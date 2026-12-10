// 交通工具（roadmap 階段 4、spec 4.5）：復古小紅車、哈士奇雪橇、飛天馴鹿雪橇
// - 駕駛邏輯（這裡）不依賴外觀；外觀是各自的模組，用 import() 載入（階段 6 起一打開就全部載入，鳥瞰看得到；spec 17.6），之後可以整個換成 Blender 模型
//   外觀模組回傳 { object（原點在地面中間、正面朝 +Z）, seat（騎的位置：坐著是臀部、站著是腳底）, pose（'sit'／'stand'）,
//   update(dt, { speed, steer, elapsed, intensity }), dispose() }；intensity 是動的程度（0 停著～1 全速，拉雪橇的動物用）
// - 停著的時候是碰撞物（擋住玩家），靠近時出現「上車」（互動提示，interactions.js）
// - 開車、雪橇：前後是油門、左右是轉向；碰撞用沿著車身的幾個圓（config 的 colliders）；駕駛中建築的入口整棟擋住，不能開進室內
// - 飛天雪橇：上車就起飛到固定高度（空中不碰撞，但不會飛出島外），下車時找下方的空地降落
// - 傳送時自動下車，全部回到停放處（reset）
// - 階段 7：拉雪橇的動物可以點（spec 18.5）：哈士奇跳一下、扭一扭，馴鹿點頭；外觀的 update 多一個 cheer（0 沒事、0～1 反應的進度）
import * as THREE from 'three'
import { movementConfig } from '../../config/movement.js'
import { rideConfig } from '../../config/rides.js'
import { vehicleConfig } from '../../config/vehicles.js'
import { worldConfig } from '../../config/world.js'
import { getPlace } from '../../data/places.js'
import { vehicles as vehicleData } from '../../data/vehicles.js'
import { groundHeight, walkableRadius } from '../ground.js'
import { facingToRy, frameToWorld, placeFrame } from '../layout.js'
import { angleDifference } from '../player/playerController.js'

const TAU = Math.PI * 2
const MODEL_ORDER = 'YXZ' // 外觀先轉方向、再前後傾、最後左右傾
const EPSILON = 1e-6

// 各種交通工具的外觀模組（動態載入）
// react：點到拉雪橇的動物時的反應（rides.js 的 clicks 裡的哪一組、播什麼音效）
const KINDS = {
  car: { load: () => import('./redCarModel.js').then((m) => () => m.createRedCarModel()) },
  sled: { load: () => import('./huskySledModel.js').then((m) => () => m.createHuskySledModel()), react: { cheer: 'husky', sound: 'woof' } },
  sleigh: {
    load: () => import('../teleport/sleighModel.js').then((m) => () => adaptSleigh(m.createSleighModel({ santa: false }))),
    flying: true,
    react: { cheer: 'reindeer', sound: 'jingle' },
  },
}

/**
 * @param {object} options
 * @param {THREE.Scene} options.scene
 * @param {object} options.collision 碰撞世界（collision.js）
 * @param {object} options.entrances 可以進去的建築（entrances.js）：駕駛中擋住、降落時避開
 * @param {object} options.interactions 互動提示（interactions.js）
 * @param {(x: number, z: number) => number} options.heightAt 腳下的高度（地形或地板）
 * @param {(x: number, z: number) => Promise} options.loadNear 等某個位置附近的區域載入（降落前）
 * @param {object} options.clicks 可以點的東西（clicks.js）
 */
export function createVehicles({ scene, collision, entrances, interactions, heightAt, loadNear, clicks }) {
  const list = vehicleData.map((data) => {
    const vehicle = {
      data,
      kind: KINDS[data.kind],
      model: null,
      loading: false,
      position: new THREE.Vector3(),
      heading: 0, // 方位角（弧度，0 = 北、順時針）
      speed: 0, // 往前為正（公尺/秒）
      steer: 0, // 方向盤（-1 左～1 右）
      pitch: 0, // 外觀的前後傾（正的是車頭往下）
      roll: 0, // 外觀的左右傾（正的是左邊往上）
      colliders: [], // 停著時的碰撞物
      flight: null, // 飛天雪橇在空中：{ phase: 'takeoff'／'cruise'／'landing', startY, target }
      cheer: 0, // 被點到的反應還剩幾秒
      click: null, // 可以點（clicks.js）
    }
    vehicle.point = interactions.add({
      kind: 'board',
      target: data.id,
      name: data.nameZh,
      x: 0,
      z: 0,
      radius: vehicleConfig.interactRadius,
      enabled: () => vehicle.model !== null && driving === null,
      run: () => board(vehicle),
    })
    return vehicle
  })
  let driving = null // 正在駕駛的交通工具
  let pendingExit = null // 下車後玩家要站的位置（index.js 每格用 takeExit() 取走）
  const exitPoint = { kind: 'exit', target: null, name: null, run: () => requestExit() }
  let hipHeight = 0 // 玩家外觀的髖部高度：坐著的時候髖部對齊座位
  const feet = new THREE.Vector3() // 騎乘時玩家腳底的位置（世界座標）

  const settingsOf = (v) => vehicleConfig[v.data.kind]
  const forward = (heading) => ({ x: Math.sin(heading), z: -Math.cos(heading) })

  // 停放處（世界座標、方位角）
  function homeOf(v) {
    const { place, x, z, facing } = v.data.home
    const frame = placeFrame(getPlace(place))
    const spot = frameToWorld(frame, x, z)
    return { x: spot.x, z: spot.z, heading: Math.PI - (frame.ry + facingToRy(facing)) } // 外觀的 rotation.y 換成方位角
  }

  function collidersAt(v, x, z, heading) {
    const f = forward(heading)
    return settingsOf(v).colliders.map((c) => ({ type: 'circle', x: x + f.x * c.z, z: z + f.z * c.z, r: c.r }))
  }

  // 停在某個位置：放到地上、加上碰撞物、「上車」的位置跟著移過去
  function park(v, x, z, heading) {
    unpark(v)
    v.position.set(x, heightAt(x, z), z)
    v.heading = heading
    v.speed = 0
    v.steer = 0
    v.flight = null
    v.colliders = collidersAt(v, x, z, heading)
    for (const c of v.colliders) collision.add(c)
    v.point.x = x
    v.point.z = z
    settleTilt(v, true)
  }

  function unpark(v) {
    for (const c of v.colliders) collision.remove(c)
    v.colliders = []
  }

  // 上車：拿掉停著的碰撞物，建築入口整棟擋住；飛天雪橇直接起飛
  function board(v) {
    if (driving || !v.model) return
    unpark(v)
    driving = v
    exitPoint.target = v.data.id
    exitPoint.name = v.data.nameZh
    entrances.setBlocked(true)
    if (v.kind.flying) v.flight = { phase: 'takeoff', startY: v.position.y, target: null }
  }

  // 下車：地上的立刻停下下車；飛天雪橇先找空地降落，落地才下車
  function requestExit() {
    const v = driving
    if (!v) return
    if (!v.kind.flying) {
      finishExit(v)
      return
    }
    if (v.flight.phase === 'landing') return
    const flight = v.flight
    flight.phase = 'landing'
    loadNear(v.position.x, v.position.z)
      .catch(() => {}) // 區域載入失敗時區域那邊會記錄錯誤，這裡照樣找空地
      .then(() => {
        if (v.flight === flight) flight.target = findLanding(v)
      })
  }

  // 結束駕駛：交通工具停在原地，玩家要站到旁邊（pendingExit）
  function finishExit(v) {
    park(v, v.position.x, v.position.z, v.heading)
    driving = null
    entrances.setBlocked(false)
    pendingExit = exitSpot(v)
  }

  // 下車的位置：左邊、右邊、後面、前面依序找沒被擋住的地方；都被擋住就站左邊再推出碰撞物
  function exitSpot(v) {
    const f = forward(v.heading)
    const right = { x: -f.z, z: f.x }
    const d = vehicleConfig.exitDistance
    const reach = Math.max(...settingsOf(v).colliders.map((c) => Math.abs(c.z) + c.r))
    const tries = [
      { x: -right.x * d, z: -right.z * d },
      { x: right.x * d, z: right.z * d },
      { x: -f.x * (reach + d), z: -f.z * (reach + d) },
      { x: f.x * (reach + d), z: f.z * (reach + d) },
    ]
    const radius = movementConfig.collisionRadius
    for (const t of tries) {
      const x = v.position.x + t.x
      const z = v.position.z + t.z
      if (!collision.blocked(x, z, radius) && !entrances.isInsideBuilding(x, z)) return { x, z, heading: v.heading }
    }
    const spot = { x: v.position.x + tries[0].x, z: v.position.z + tries[0].z }
    collision.resolve(spot, radius)
    return { ...spot, heading: v.heading }
  }

  // 降落的空地：從正下方一圈一圈往外找，碰撞圓都沒碰到東西、不在建築裡、地面夠平的地方；都找不到就回停放處
  function findLanding(v) {
    const l = vehicleConfig.sleigh.landing
    for (let ring = 0; ring * l.step <= l.search; ring++) {
      const r = ring * l.step
      const count = ring === 0 ? 1 : Math.ceil((TAU * r) / l.step)
      for (let i = 0; i < count; i++) {
        const a = (i / count) * TAU
        const x = v.position.x + Math.sin(a) * r
        const z = v.position.z - Math.cos(a) * r
        if (canLand(v, x, z)) return { x, z }
      }
    }
    return homeOf(v)
  }

  function canLand(v, x, z) {
    const l = vehicleConfig.sleigh.landing
    if (groundHeight(x, z) < worldConfig.seaLevel) return false
    const center = heightAt(x, z)
    return collidersAt(v, x, z, v.heading).every(
      (c) =>
        !collision.blocked(c.x, c.z, c.r + l.clearance) &&
        !entrances.isInsideBuilding(c.x, c.z) &&
        Math.abs(heightAt(c.x, c.z) - center) <= l.maxStep,
    )
  }

  // 地上：油門、煞車、轉向，沿著車身的碰撞圓推開障礙物
  function drive(v, dt, { throttle, steer }) {
    const s = settingsOf(v)
    const target = throttle > 0 ? s.maxSpeed * throttle : throttle < 0 ? s.reverseSpeed * throttle : 0
    let rate = Math.abs(target) > Math.abs(v.speed) ? s.acceleration : s.drag
    if (v.speed * target < 0) rate = s.braking // 往反方向推：煞車
    v.speed = approach(v.speed, target, rate * dt)
    v.steer = approach(v.steer, steer, vehicleConfig.steerRate * dt)
    v.heading += v.steer * s.steer * clamp(v.speed / s.steerSpeed, -1, 1) * dt

    const f = forward(v.heading)
    const distance = v.speed * dt
    if (Math.abs(distance) > EPSILON) {
      const startX = v.position.x
      const startZ = v.position.z
      const steps = Math.ceil(Math.abs(distance) / movementConfig.maxStepLength)
      for (let i = 0; i < steps; i++) {
        v.position.x += (f.x * distance) / steps
        v.position.z += (f.z * distance) / steps
        pushOut(v, s)
      }
      // 撞到東西：實際往前走的距離比想走的少，速度照比例減少
      const moved = (v.position.x - startX) * f.x + (v.position.z - startZ) * f.z
      const ratio = clamp(moved / distance, 0, 1)
      v.speed *= 1 - vehicleConfig.collisionSlowdown * (1 - ratio)
    }
    v.position.y = heightAt(v.position.x, v.position.z)
    settleTilt(v, false, dt)
  }

  // 幾個碰撞圓各自推出障礙物，整台車照平均的推力移動（不轉向）
  function pushOut(v, s) {
    const f = forward(v.heading)
    const circle = { x: 0, z: 0 }
    for (let k = 0; k < vehicleConfig.collisionIterations; k++) {
      let sumX = 0
      let sumZ = 0
      let pushed = 0
      for (const c of s.colliders) {
        circle.x = v.position.x + f.x * c.z
        circle.z = v.position.z + f.z * c.z
        const beforeX = circle.x
        const beforeZ = circle.z
        collision.resolve(circle, c.r)
        if (circle.x !== beforeX || circle.z !== beforeZ) {
          sumX += circle.x - beforeX
          sumZ += circle.z - beforeZ
          pushed++
        }
      }
      if (pushed === 0) return
      v.position.x += sumX / pushed
      v.position.z += sumZ / pushed
    }
  }

  // 依地形前後左右傾斜（immediate：直接到位，停放時用）
  function settleTilt(v, immediate, dt = 0) {
    const s = settingsOf(v)
    if (!s.tilt) {
      v.pitch = 0 // 飛天雪橇停下來：擺正
      v.roll = 0
      return
    }
    const f = forward(v.heading)
    const d = s.tilt.sample
    const h = (x, z) => heightAt(v.position.x + x, v.position.z + z)
    const pitch = -Math.atan2(h(f.x * d, f.z * d) - h(-f.x * d, -f.z * d), d * 2)
    const roll = Math.atan2(h(f.z * d, -f.x * d) - h(-f.z * d, f.x * d), d * 2) // 左邊（-right）比右邊高：往右傾
    const t = immediate ? 1 : 1 - Math.exp(-s.tilt.rate * dt)
    v.pitch += (pitch - v.pitch) * t
    v.roll += (roll - v.roll) * t
  }

  // 空中：起飛（往上升，越高越能往前飛）→ 巡航 → 降落（飛到空地上方，再往下降）
  function fly(v, dt, { throttle, steer }) {
    const s = vehicleConfig.sleigh
    const flight = v.flight
    const startY = v.position.y
    let climb = 0
    if (flight.phase !== 'landing') {
      v.position.y = Math.min(s.altitude, v.position.y + s.climbRate * dt)
      if (v.position.y >= s.altitude) flight.phase = 'cruise'
      const lift = clamp((v.position.y - flight.startY) / Math.max(EPSILON, s.altitude - flight.startY), 0, 1)
      const target = s.maxSpeed * Math.max(0, throttle) * lift
      v.speed = approach(v.speed, target, (target > v.speed ? s.acceleration : s.drag) * dt)
      v.steer = approach(v.steer, steer, vehicleConfig.steerRate * dt)
      v.heading += v.steer * s.steer * dt
      move(v, v.speed * dt)
    } else if (flight.target) {
      const dx = flight.target.x - v.position.x
      const dz = flight.target.z - v.position.z
      const distance = Math.hypot(dx, dz)
      v.steer = approach(v.steer, 0, vehicleConfig.steerRate * dt)
      if (distance > s.landing.arrive) {
        // 先轉向空地、飛過去（高度不變，才不會撞穿樹和建築）
        v.heading += clamp(angleDifference(v.heading, Math.atan2(dx, -dz)), -s.steer * dt, s.steer * dt)
        v.speed = approach(v.speed, s.landing.speed, s.acceleration * dt)
        const step = Math.min(distance, v.speed * dt)
        v.position.x += (dx / distance) * step
        v.position.z += (dz / distance) * step
      } else {
        v.speed = approach(v.speed, 0, s.drag * dt)
        const floor = heightAt(flight.target.x, flight.target.z)
        v.position.y = Math.max(floor, v.position.y - s.descentRate * dt)
        if (v.position.y <= floor) {
          v.position.x = flight.target.x
          v.position.z = flight.target.z
          finishExit(v)
          return
        }
      }
    } else {
      v.speed = approach(v.speed, 0, s.drag * dt) // 等空地找好：停在空中
      move(v, v.speed * dt)
    }
    climb = dt > 0 ? (v.position.y - startY) / dt : 0
    const t = 1 - Math.exp(-s.tiltRate * dt)
    v.roll += (v.steer * s.bank - v.roll) * t
    v.pitch += (-climb * s.pitchPerClimb - v.pitch) * t
  }

  // 空中往前移動，不會飛出島外
  function move(v, distance) {
    const f = forward(v.heading)
    v.position.x += f.x * distance
    v.position.z += f.z * distance
    const limit = walkableRadius()
    const r = Math.hypot(v.position.x, v.position.z)
    if (r > limit) {
      v.position.x *= limit / r
      v.position.z *= limit / r
    }
  }

  // 載入外觀；載入後一直留著
  function loadModel(v) {
    v.loading = true
    return v.kind
      .load()
      .then((create) => {
        v.model = create()
        v.model.object.rotation.order = MODEL_ORDER
        scene.add(v.model.object)
        const react = v.kind.react
        if (react) {
          v.click = clicks.add({
            object: v.model.object,
            react() {
              v.cheer = rideConfig.clicks[react.cheer].seconds
              return { sound: react.sound }
            },
          })
        }
      })
      .catch((error) => {
        v.loading = false // 下次靠近再試
        console.error('交通工具外觀載入失敗：', v.data.id, error)
      })
  }

  function placeModel(v, dt, elapsed) {
    const o = v.model.object
    o.position.copy(v.position)
    o.rotation.set(v.pitch, Math.PI - v.heading, v.roll) // 外觀面向 +Z，換成方位角
    const s = settingsOf(v)
    const moving = v === driving ? Math.min(1, Math.abs(v.speed) / s.maxSpeed + (v.flight ? 1 : 0)) : 0
    v.cheer = Math.max(0, v.cheer - dt)
    const cheer = v.cheer > 0 ? 1 - v.cheer / rideConfig.clicks[v.kind.react.cheer].seconds : 0
    v.model.update(dt, { speed: v.speed, steer: v.steer, elapsed, intensity: moving, cheer })
  }

  // 一開始全部停在停放處
  for (const v of list) {
    const home = homeOf(v)
    park(v, home.x, home.z, home.heading)
  }

  return {
    /**
     * 每一格
     * @param {number} dt
     * @param {object} options
     * @param {{ x: number, z: number }} options.player 玩家（或正在駕駛的交通工具）的位置
     * @param {{ throttle: number, steer: number }} options.controls 駕駛的輸入（-1～1）
     * @param {number} options.elapsed
     * @param {number} options.hipHeight 玩家外觀的髖部高度（playerModel.hipHeight）
     * @param {boolean} [options.paused] 鳥瞰中：正在駕駛的交通工具停在原地（spec 17.1）
     */
    update(dt, { player, controls, elapsed, hipHeight: hip, paused = false }) {
      hipHeight = hip
      for (const v of list) {
        if (!v.model && !v.loading && Math.hypot(v.position.x - player.x, v.position.z - player.z) < vehicleConfig.modelLoadDistance) loadModel(v)
      }
      if (driving && !paused) {
        if (driving.kind.flying) fly(driving, dt, controls)
        else drive(driving, dt, controls)
      }
      for (const v of list) if (v.model) placeModel(v, dt, elapsed)
      if (driving?.model) {
        driving.model.object.updateMatrixWorld()
        feet.copy(riderLocal(driving)).applyMatrix4(driving.model.object.matrixWorld)
      }
    },

    /** 騎乘中玩家的外觀放到座位上（外觀變成交通工具的子物件，跟著前後左右傾）；沒在騎就回傳 false */
    placeRider(object) {
      if (!driving?.model) return false
      if (object.parent !== driving.model.object) driving.model.object.add(object)
      object.position.copy(riderLocal(driving))
      object.rotation.set(0, 0, 0)
      return true
    },

    /** 取走下車後玩家要站的位置（沒有就是 null） */
    takeExit() {
      const spot = pendingExit
      pendingExit = null
      return spot
    },

    /** 一打開時：全部的外觀都載入（鳥瞰看得到，spec 17.6）；載入失敗的靠近時再試 */
    loadAll() {
      return Promise.all(list.filter((v) => !v.model && !v.loading).map(loadModel))
    },

    /** 進鳥瞰：正在駕駛的交通工具停下來（回到人物後從停著開始開） */
    stop() {
      if (!driving) return
      driving.speed = 0
      driving.steer = 0
    },

    /** 傳送：正在駕駛就立刻下車（不用找空地），全部回到停放處 */
    reset() {
      if (driving) {
        driving = null
        entrances.setBlocked(false)
      }
      pendingExit = null
      for (const v of list) {
        const home = homeOf(v)
        park(v, home.x, home.z, home.heading)
      }
    },

    /** 開發面板改了設定：停著的外觀重新建立（下次 update 載入）、重新放到地上（碰撞圓的大小、位置、地形高度） */
    applyConfig() {
      for (const v of list) {
        if (v === driving) continue
        if (v.model) {
          scene.remove(v.model.object)
          v.model.dispose()
          v.model = null
          v.loading = false
        }
        if (v.click) {
          clicks.remove(v.click)
          v.click = null
        }
        park(v, v.position.x, v.position.z, v.heading)
      }
    },

    /** 正在駕駛的交通工具（沒有就是 null）：{ id, kind, heading, speed, position（騎乘時玩家腳底）, pose（坐著／站著）, camera } */
    get driving() {
      if (!driving) return null
      const { data, heading, speed, model } = driving
      return { id: data.id, kind: data.kind, heading, speed, position: feet, pose: model?.pose ?? 'sit', camera: settingsOf(driving).camera }
    },

    /** 互動提示：駕駛中只有「下車」、降落中什麼都沒有；沒在駕駛是 undefined（照距離找） */
    get interaction() {
      if (!driving) return undefined
      if (driving.flight?.phase === 'landing') return null
      return exitPoint
    },

    /** 除錯用 */
    debug: { list, board, requestExit },
  }

  // 騎乘的位置（交通工具自己的座標）：坐著的話外觀的臀部對齊座位
  function riderLocal(v) {
    const local = v.model.seat.clone()
    if (v.model.pose === 'sit') local.y -= hipHeight
    return local
  }
}

// 傳送動畫的雪橇外觀換成交通工具的介面：座位、坐著、馴鹿依飛行的程度奔跑、被點到點頭
function adaptSleigh(model) {
  return { ...model, pose: 'sit', update: (dt, { elapsed, intensity, cheer }) => model.update(elapsed, intensity, cheer) }
}

function approach(value, target, maxStep) {
  if (value < target) return Math.min(target, value + maxStep)
  return Math.max(target, value - maxStep)
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value))
}
