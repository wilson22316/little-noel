// 路人（roadmap 階段 3）：在第 1、2 圈環狀路上散步的圓頭小人（spec 8）
// 行為：順時針走外側車道、逆時針走內側車道；經過已經蓋好的店門口，有時停下來看一下；
// 玩家擋在前面就停下來等，等太久就掉頭（斜斜地走到另一邊的車道）；同一條車道和前面的人保持距離
// 只管走路；外觀在 src/world/characters/townsfolkModel.js（之後可整個換成 Blender 模型）
// 人數看畫質（characters.js townsfolk.count），由 index.js 呼叫 setCount()
// 階段 7（spec 18.5）：被點到時停下來、轉向點的人、揮手（greet）；點擊判定用身體中間的一顆球（pick），不依賴外觀
import * as THREE from 'three'
import { characterConfig } from '../../config/characters.js'
import { rideConfig } from '../../config/rides.js'
import { worldConfig } from '../../config/world.js'
import { getPlace } from '../../data/places.js'
import { createTownsfolkModel } from '../characters/townsfolkModel.js'
import { createRandom } from '../noise.js'
import { angleDifference } from '../player/playerController.js'

const SEED_OFFSET = 9 // 亂數和其他東西錯開
const TAU = Math.PI * 2
const QUARTER = Math.PI / 2
const DEGREES_TO_RADIANS = Math.PI / 180
const HALF = 0.5
const GOLDEN = 0.618033988749895 // 起點的方位每個人差黃金比例圈：只出現前幾個人（畫質低）時也平均分散在圈上
const ON_LANE = 0.01 // 離自己車道中心幾公尺以內算已經走在車道上（不是正在換車道）

// 從 from 往 dir 方向（1 順時針、-1 逆時針）走到 to 要轉多少弧度（0～2π）
function arc(from, to, dir) {
  return ((((to - from) * dir) % TAU) + TAU) % TAU
}

/**
 * @param {object} options
 * @param {(x: number, z: number) => number} options.heightAt 地面高度
 * @param {object} options.collision 碰撞世界（玩家撞得到路人）
 * @returns {{ object: THREE.Object3D, update(dt: number, state: { player: { x: number, z: number } }): void, setCount(n: number): void, dispose(): void }}
 */
export function createTownsfolk({ heightAt, collision }) {
  const t = characterConfig.townsfolk
  const m = t.motion
  const random = createRandom(worldConfig.seed + SEED_OFFSET)
  const max = Math.max(...Object.values(t.count))
  const between = (range) => range.min + random() * (range.max - range.min)

  // 外觀：每個人從清單裡挑
  const p = t.palettes
  const choose = (list) => list[Math.floor(random() * list.length)]
  const looks = Array.from({ length: max }, () => ({
    coat: choose(p.coats),
    hat: choose(p.hats),
    accent: choose(p.accents),
    legs: choose(p.legs),
    skin: choose(p.skins),
    height: between(t.height),
  }))
  const model = createTownsfolkModel(looks)

  // 每圈路：兩條車道的半徑、會停下來看的店（已經蓋好的）
  const roads = t.rings.map((ring) => {
    const road = worldConfig.ringRoads[ring.road]
    const offset = road.width / 2 - t.laneInset
    return {
      share: ring.share,
      lane: (dir) => road.radius + dir * offset, // 順時針（1）走外側、逆時針（-1）走內側
      shops: ring.shops
        .map((id) => getPlace(id))
        .filter((place) => place.phase <= worldConfig.builtPhase)
        .map((place) => place.angle * DEGREES_TO_RADIANS),
    }
  })

  // 分圈：依比例輪流分（只出現前幾個人時也照比例）；方向一半一半
  const assigned = roads.map(() => 0)
  const people = looks.map((look, i) => {
    let k = 0
    roads.forEach((road, r) => {
      if (road.share * (i + 1) - assigned[r] > roads[k].share * (i + 1) - assigned[k]) k = r
    })
    assigned[k]++
    const dir = random() < HALF ? 1 : -1
    const angle = ((i * GOLDEN) % 1) * TAU
    const person = {
      road: roads[k],
      dir,
      angle, // 在圈上的方位（弧度，0 = 北、順時針）
      radius: roads[k].lane(dir),
      heading: angle + dir * QUARTER,
      speed: between(t.speed),
      wait: 0, // 停在店門口還要看多久
      greet: 0, // 被點到：還要停下來揮手多久
      greetX: 0, // 轉向哪裡（點的人）
      greetZ: 0,
      blocked: 0, // 被玩家擋住多久了
      walked: 0, // 走了多遠（腳步的相位）
      stride: 0, // 腳步的幅度（0～1；停下來時慢慢收回）
      x: 0,
      y: 0,
      z: 0,
      collider: { type: 'circle', x: 0, z: 0, r: t.colliderRadius },
      active: false,
    }
    place(person)
    return person
  })
  let count = 0

  function place(person) {
    person.x = person.radius * Math.sin(person.angle)
    person.z = -person.radius * Math.cos(person.angle)
    person.y = heightAt(person.x, person.z)
  }

  function onLane(person) {
    return Math.abs(person.road.lane(person.dir) - person.radius) < ON_LANE
  }

  // 前面 followGap 以內有人要等：同一條車道、同方向的人（排隊）；
  // 或迎面來、掉頭後正在換車道、還沒離開這條車道的人（等它過去，不迎面穿過）。
  // 自己正在換車道時不等迎面的人，才不會兩個人互相等
  function crowdedAhead(person) {
    for (let i = 0; i < count; i++) {
      const other = people[i]
      if (other === person || other.road !== person.road) continue
      const gap = arc(person.angle, other.angle, person.dir) // 剛好同一點時兩個都不算在前面，才不會互相等
      if (gap === 0 || gap * person.radius >= t.followGap) continue
      if (other.dir === person.dir) return true
      if (onLane(person) && !onLane(other) && Math.abs(other.radius - person.radius) < t.followGap) return true
    }
    return false
  }

  // 玩家在前面 personalSpace 以內、左右 blockAngle 以內
  function playerAhead(person, player, walkHeading) {
    const dx = player.x - person.x
    const dz = player.z - person.z
    if (Math.hypot(dx, dz) > t.personalSpace) return false
    return Math.abs(angleDifference(walkHeading, Math.atan2(dx, -dz))) < t.blockAngle * DEGREES_TO_RADIANS
  }

  function step(person, dt, player) {
    // 要走的方向：沿著車道；掉頭後還沒到另一邊的車道時，斜斜地走過去
    const toLane = person.road.lane(person.dir) - person.radius
    const sideways = Math.sign(toLane) * Math.min(Math.abs(toLane) / Math.max(dt, Number.EPSILON), t.laneChange)
    const forward = Math.sqrt(Math.max(0, person.speed * person.speed - sideways * sideways))
    const along = person.angle + person.dir * QUARTER // 沿著車道往前的方位
    const walkHeading = along - Math.atan2(sideways * person.dir, forward) // 圈外（半徑變大）在順時針走時是左手邊、逆時針時是右手邊

    let target = walkHeading
    let moving = false
    if (person.greet > 0) {
      person.greet -= dt
      target = Math.atan2(person.greetX - person.x, person.z - person.greetZ) // 面向點的人
    } else if (person.wait > 0) {
      person.wait -= dt
      target = person.angle // 面向圈外的店
    } else if (playerAhead(person, player, walkHeading)) {
      person.blocked += dt
      if (person.blocked > t.giveUp) {
        person.dir = -person.dir // 掉頭：下一格開始往另一邊的車道走
        person.blocked = 0
      }
    } else {
      person.blocked = 0
      moving = !crowdedAhead(person)
    }

    // 轉身；方向還差很多時先原地轉，轉得差不多了才邁步
    const turn = angleDifference(person.heading, target)
    person.heading += Math.sign(turn) * Math.min(Math.abs(turn), t.turnSpeed * dt)
    moving &&= Math.abs(turn) < t.turnBeforeWalk * DEGREES_TO_RADIANS

    if (moving) {
      const before = person.angle
      person.angle = (((person.angle + (person.dir * forward * dt) / person.radius) % TAU) + TAU) % TAU
      person.radius += sideways * dt
      person.walked += person.speed * dt
      // 經過店門口：有時停下來看一下
      const passed = arc(before, person.angle, person.dir)
      const reached = (shop) => {
        const a = arc(before, shop, person.dir)
        return a > 0 && a <= passed
      }
      if (person.road.shops.some(reached) && random() < t.stop.chance) {
        person.wait = between(t.stop.seconds)
      }
      collision.remove(person.collider)
      place(person)
      person.collider.x = person.x
      person.collider.z = person.z
      collision.add(person.collider)
    }
    person.stride += ((moving ? 1 : 0) - person.stride) * (1 - Math.exp(-m.settleRate * dt))
  }

  let clock = 0 // 揮手的節奏
  function pose(person, i) {
    const phase = (person.walked / m.strideLength) * Math.PI
    const legSwing = Math.sin(phase) * m.swing * person.stride
    const arms = [-legSwing * m.armSwing, legSwing * m.armSwing] // 手和同一邊的腳反方向擺
    if (person.greet > 0) arms[1] = wave.arm + Math.sin(clock * wave.speed) * wave.swing // 舉起一隻手揮
    model.setPose(i, {
      x: person.x,
      y: person.y,
      z: person.z,
      heading: person.heading,
      bob: Math.abs(Math.cos(phase)) * m.bob * person.stride, // 兩腳併攏時最高（同 playerModel.js）
      legSwing,
      arms,
    })
  }

  // 點擊判定（spec 18.5）：身體中間一顆球，回傳最近被打到的人
  const g = rideConfig.clicks.townsfolk
  const wave = g.wave
  const center = new THREE.Vector3()
  const sphere = new THREE.Sphere()
  const hitPoint = new THREE.Vector3()
  function pick(raycaster) {
    let best = null
    for (let i = 0; i < count; i++) {
      const person = people[i]
      const height = looks[i].height
      sphere.set(center.set(person.x, person.y + height * g.pickHeight, person.z), height * g.pickRadius)
      if (!raycaster.ray.intersectSphere(sphere, hitPoint)) continue
      const distance = hitPoint.distanceTo(raycaster.ray.origin)
      if (!best || distance < best.distance) best = { index: i, distance, point: hitPoint.clone() }
    }
    return best
  }

  function setCount(n) {
    const next = Math.min(Math.max(0, n), max)
    people.forEach((person, i) => {
      const active = i < next
      if (active && !person.active) {
        person.collider.x = person.x
        person.collider.z = person.z
        collision.add(person.collider)
      }
      if (!active && person.active) collision.remove(person.collider)
      person.active = active
    })
    count = next
    model.setCount(next)
    for (let i = 0; i < count; i++) pose(people[i], i)
    model.commit()
  }

  return {
    object: model.object,
    /** 每一格：走路、停下、讓路，再更新外觀 */
    update(dt, { player }) {
      clock += dt
      for (let i = 0; i < count; i++) {
        step(people[i], dt, player)
        pose(people[i], i)
      }
      model.commit()
    },
    setCount,
    pick,
    /** 第 i 個人被點到：停下來、轉向 (x, z)、揮手 seconds 秒 */
    greet(i, x, z) {
      Object.assign(people[i], { greet: g.seconds, greetX: x, greetZ: z, blocked: 0 })
    },
    /** 第 i 個人頭頂上面（對話框的位置） */
    head(i, out) {
      const person = people[i]
      return out.set(person.x, person.y + looks[i].height + g.bubbleHeight, person.z)
    },
    dispose() {
      for (const person of people) if (person.active) collision.remove(person.collider)
      model.dispose()
    },
  }
}
