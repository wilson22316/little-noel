// 自己家火爐旁的小狗小貓的行為（roadmap 階段 5、spec 16）：外觀在 characters/petModels.js，這裡只透過它的介面擺姿勢
// - 小狗：趴著睡覺、醒來坐著搖尾巴看看四周；「摸摸」：站起來面向玩家、搖尾巴跳幾下，坐一下再趴下去睡
// - 小貓：趴著睡覺、偶爾抬頭看看；「戳一戳」：喵一聲，走去地毯角落玩毛線球，玩完走回墊子趴下（走開時不能戳）
// 座標是建築自己的座標（同 interiors/home.js），高度是世界高度（地板已經算進去）
import * as THREE from 'three'
import { activityConfig } from '../../config/activities.js'
import { createCatModel, createDogModel } from '../characters/petModels.js'
import { angleDifference } from '../player/playerController.js'
import { createYarnModel } from './homeProps.js'

const UP = new THREE.Vector3(0, 1, 0)

const randomBetween = ({ min, max }) => min + Math.random() * (max - min)
// 從 (x, z) 看向 (toX, toZ) 的 rotation.y（外觀面向 +Z）
const facingTo = (x, z, toX, toZ) => Math.atan2(toX - x, toZ - z)
const turnToward = (from, to, maxStep) => {
  const turn = angleDifference(from, to)
  return from + Math.sign(turn) * Math.min(Math.abs(turn), maxStep)
}

/**
 * @param {object} options
 * @param {{ x: number, y: number, z: number }} options.dog 小狗的墊子（墊子上面）
 * @param {{ x: number, y: number, z: number }} options.cat 小貓的墊子
 * @param {number} options.facing 墊子上的寵物平常面向哪裡（rotation.y）
 * @param {number} options.floorY 地板的高度（毛線球放在地上）
 * @param {object} options.context 音效（activities.js 的 createActivityContext）
 */
export function createPets({ dog: dogSpot, cat: catSpot, facing, floorY, context }) {
  const p = activityConfig.home.pets
  const object = new THREE.Group()

  // 小狗
  const dog = { model: createDogModel(), state: 'sleep', timer: randomBetween(p.dog.sleep), ry: facing }
  // 小貓：x、z 是現在的位置（會走去玩毛線球）
  const cat = { model: createCatModel(), state: 'sleep', timer: randomBetween(p.cat.sleep), ry: facing, x: catSpot.x, z: catSpot.z, played: 0 }
  // 毛線球：滾動時繞著球心轉，所以外觀（原點在球底）往下放一個半徑
  const yarn = createYarnModel()
  const yarnPivot = new THREE.Group()
  yarnPivot.add(yarn.object)
  yarn.object.position.y = -p.yarn.radius
  const yarnHome = new THREE.Vector3(p.yarn.x, floorY + p.yarn.radius, p.yarn.z)
  yarnPivot.position.copy(yarnHome)
  object.add(dog.model.object, cat.model.object, yarnPivot)

  // 小貓玩毛線球時站的地方：毛線球往墊子那邊 reach 公尺
  const toCushion = new THREE.Vector2(catSpot.x - p.yarn.x, catSpot.z - p.yarn.z).normalize()
  const playSpot = { x: p.yarn.x + toCushion.x * p.cat.reach, z: p.yarn.z + toCushion.y * p.cat.reach }
  const rollAxis = new THREE.Vector3(-toCushion.x, 0, -toCushion.y).cross(UP).negate() // 往遠離小貓的方向滾
  let player = { x: 0, z: 0 }

  // 戳小貓：喵一聲，走去玩毛線球（走開的時候不能戳）
  const canPoke = () => cat.state === 'sleep' || cat.state === 'look'
  function pokeCat() {
    cat.state = 'toYarn'
    context.sound('meow')
  }

  /** 小狗開心：站起來面向玩家、搖尾巴、跳幾下（被摸、禮物送完的時候） */
  function cheerDog() {
    dog.state = 'happy'
    dog.timer = p.dog.happy.seconds
    context.sound('woof')
  }

  function updateDog(dt, elapsed) {
    const d = p.dog
    dog.timer -= dt
    let pose = 'lie'
    let hop = 0
    let look = 0
    let target = facing
    if (dog.state === 'sleep') {
      if (dog.timer <= 0) Object.assign(dog, { state: 'awake', timer: randomBetween(d.awake) })
    } else if (dog.state === 'awake') {
      pose = 'sit'
      look = Math.sin(elapsed * d.lookSpeed) * d.lookAround
      if (dog.timer <= 0) Object.assign(dog, { state: 'sleep', timer: randomBetween(d.sleep) })
    } else {
      // happy：timer 從 seconds 倒數，跳 hops 下
      pose = 'stand'
      target = facingTo(dogSpot.x, dogSpot.z, player.x, player.z)
      const progress = 1 - Math.max(0, dog.timer) / d.happy.seconds
      hop = Math.abs(Math.sin(progress * d.happy.hops * Math.PI)) * d.happy.hopHeight
      if (dog.timer <= 0) Object.assign(dog, { state: 'awake', timer: d.afterHappy })
    }
    dog.ry = turnToward(dog.ry, target, p.turnSpeed * dt)
    dog.model.object.position.set(dogSpot.x, dogSpot.y + hop, dogSpot.z)
    dog.model.object.rotation.y = dog.ry
    dog.model.update(dt, { pose, wag: dog.state === 'sleep' ? 0 : 1, awake: dog.state !== 'sleep', look })
  }

  // 小貓往 (x, z) 走；走到了回傳 true
  function walkCat(dt, x, z) {
    const dx = x - cat.x
    const dz = z - cat.z
    const distance = Math.hypot(dx, dz)
    const step = Math.min(distance, p.cat.walkSpeed * dt)
    if (distance > 0) {
      cat.x += (dx / distance) * step
      cat.z += (dz / distance) * step
      cat.ry = turnToward(cat.ry, Math.atan2(dx, dz), p.turnSpeed * dt)
    }
    return distance - step <= p.cat.arrive
  }

  function updateCat(dt, elapsed) {
    const c = p.cat
    cat.timer -= dt
    let pose = 'lie'
    let walk = 0
    let paw = 0
    let look = 0
    let roll = 0
    if (cat.state === 'sleep') {
      cat.ry = turnToward(cat.ry, facing, p.turnSpeed * dt)
      if (cat.timer <= 0) Object.assign(cat, { state: 'look', timer: randomBetween(c.look) })
    } else if (cat.state === 'look') {
      pose = 'sit'
      look = Math.sin(elapsed * c.lookSpeed) * c.lookAround
      if (cat.timer <= 0) Object.assign(cat, { state: 'sleep', timer: randomBetween(c.sleep) })
    } else if (cat.state === 'toYarn') {
      pose = 'stand'
      walk = c.walkSpeed
      if (walkCat(dt, playSpot.x, playSpot.z)) Object.assign(cat, { state: 'play', timer: c.play.seconds })
    } else if (cat.state === 'play') {
      // 面向毛線球，右前腳一直撥；毛線球前後滾 rolls 趟，玩完剛好滾回原位
      pose = 'stand'
      const played = c.play.seconds - Math.max(0, cat.timer)
      paw = Math.max(0, Math.sin(played * c.play.swipeSpeed))
      roll = Math.sin((played / c.play.seconds) * c.play.rolls * Math.PI) * c.play.roll
      cat.ry = turnToward(cat.ry, facingTo(cat.x, cat.z, p.yarn.x, p.yarn.z), p.turnSpeed * dt)
      if (cat.timer <= 0) cat.state = 'back'
    } else {
      // back：走回墊子，到了就趴下睡
      pose = 'stand'
      walk = c.walkSpeed
      if (walkCat(dt, catSpot.x, catSpot.z)) Object.assign(cat, { state: 'sleep', timer: randomBetween(c.sleep) })
    }
    cat.model.object.position.set(cat.x, catSpot.y, cat.z)
    cat.model.object.rotation.y = cat.ry
    const awake = cat.state !== 'sleep'
    cat.model.update(dt, { pose, walk, paw, awake, look, wag: awake ? 1 : 0 })

    // 毛線球：沿著滾的方向移動，滾多遠就轉多少
    yarnPivot.position.set(yarnHome.x - toCushion.x * roll, yarnHome.y, yarnHome.z - toCushion.y * roll)
    yarnPivot.quaternion.setFromAxisAngle(rollAxis, roll / p.yarn.radius)
  }

  return {
    object,
    // 互動點（建築自己的座標）
    interactions: [
      { kind: 'pet', target: 'dog', x: dogSpot.x, z: dogSpot.z, radius: p.interactRadius, run: cheerDog },
      { kind: 'poke', target: 'cat', x: catSpot.x, z: catSpot.z, radius: p.interactRadius, enabled: canPoke, run: pokeCat },
    ],
    // 點小狗小貓（階段 7、spec 18.5）：反應和上面的互動一樣
    clicks: [
      { object: dog.model.object, run: cheerDog },
      { object: cat.model.object, enabled: canPoke, run: pokeCat },
    ],
    /** 禮物送完：小狗開心一下 */
    celebrate: cheerDog,
    /** 每格；playerLocal 是玩家在建築自己座標的位置 */
    update(dt, elapsed, playerLocal) {
      player = playerLocal
      updateDog(dt, elapsed)
      updateCat(dt, elapsed)
    },
    dispose() {
      dog.model.dispose()
      cat.model.dispose()
      yarn.dispose()
    },
  }
}
