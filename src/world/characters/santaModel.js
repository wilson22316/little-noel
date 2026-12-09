// 坐在雪橇上的聖誕老人的外觀（傳送動畫，spec 5）：圓滾滾的紅衣、白鬍子、往後倒的尖帽、左手拉韁繩、右手揮手
// 和玩家的聖誕老人換裝同一種畫法（圓頭小人）；之後可以整個換成 Blender 模型（roadmap 階段 6）
// 介面：createSantaModel() → { object（原點在座位上、面向 +Z）, update(elapsed), dispose() }
import * as THREE from 'three'
import { characterConfig } from '../../config/characters.js'
import { createBuilder } from '../buildings/kit.js'

const HALF = 0.5
const LEG_SPREAD = 0.16 // 兩腳左右距離的一半
const LEG_LIFT = 0.12 // 大腿離座位多高
const REINS_HAND_SPREAD = 0.15 // 拉韁繩的手往中間收多少
const UP = new THREE.Vector3(0, 1, 0)

export function createSantaModel() {
  const c = characterConfig.santa
  const colors = c.colors
  const seg = c.segments
  const sphere = (radius) => new THREE.SphereGeometry(radius, seg, seg / 2)
  const capsule = (radius, totalLength) => new THREE.CapsuleGeometry(radius, Math.max(0, totalLength - radius * 2), seg / 4, seg)

  const builder = createBuilder()
  // 肚子、衣襬的白毛、腰帶、扣環
  builder.solid(sphere(c.belly.radius), colors.coat, { y: c.belly.y, sy: c.belly.squash })
  builder.solid(new THREE.TorusGeometry(c.hem.radius, c.hem.tube, seg / 2, seg), colors.fur, { y: c.hem.y, rx: Math.PI * HALF })
  builder.solid(new THREE.CylinderGeometry(c.belt.radius, c.belt.radius, c.belt.height, seg), colors.belt, { y: c.belt.y })
  builder.solid(new THREE.BoxGeometry(c.buckle.width, c.buckle.height, c.buckle.depth), colors.buckle, { y: c.belt.y, z: c.belt.radius })
  // 坐著：大腿往前伸，前端是靴子
  for (const side of [-1, 1]) {
    builder.solid(capsule(c.leg.radius, c.leg.length), colors.coat, {
      x: side * LEG_SPREAD,
      y: LEG_LIFT,
      z: c.leg.length * HALF,
      rx: Math.PI * HALF,
    })
    builder.solid(sphere(c.leg.boot), colors.boots, { x: side * LEG_SPREAD, y: LEG_LIFT, z: c.leg.length })
  }
  // 頭、眼睛、鬍子、八字鬍、鼻子
  const h = c.head
  builder.solid(sphere(h.radius), colors.skin, { y: h.y })
  for (const side of [-1, 1]) {
    builder.solid(sphere(c.eyes.radius), colors.eyes, { x: side * c.eyes.spread, y: h.y + c.eyes.lift, z: c.eyes.out })
    builder.solid(sphere(c.mustache.radius), colors.beard, { x: side * c.mustache.spread, y: h.y - c.mustache.drop, z: c.mustache.out })
  }
  builder.solid(sphere(1), colors.beard, { y: h.y - c.beard.drop, z: c.beard.out, sx: c.beard.x, sy: c.beard.y, sz: c.beard.z })
  builder.solid(sphere(c.nose.radius), colors.nose, { y: h.y, z: c.nose.out })
  // 尖帽：以帽緣中心為支點往後倒，帽尖有毛球
  const hat = c.hat
  const brimY = h.y + hat.lift
  builder.solid(new THREE.TorusGeometry(hat.radius, hat.brim, seg / 2, seg), colors.fur, { y: brimY, rx: Math.PI * HALF })
  builder.solid(new THREE.ConeGeometry(hat.radius, hat.height, seg), colors.coat, {
    y: brimY + (hat.height / 2) * Math.cos(hat.tilt),
    z: (-hat.height / 2) * Math.sin(hat.tilt),
    rx: -hat.tilt,
  })
  builder.solid(sphere(hat.pompom), colors.fur, { y: brimY + hat.height * Math.cos(hat.tilt), z: -hat.height * Math.sin(hat.tilt) })
  // 左手往前拉韁繩
  const a = c.arm
  const shoulder = { x: -a.shoulder.x, y: a.shoulder.y }
  const hand = { x: shoulder.x + REINS_HAND_SPREAD, y: shoulder.y - c.reins.drop, z: c.reins.reach }
  const reach = new THREE.Vector3(hand.x - shoulder.x, hand.y - shoulder.y, hand.z)
  const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, reach.clone().normalize()))
  builder.solid(capsule(a.radius, reach.length()), colors.coat, {
    x: shoulder.x + reach.x / 2,
    y: shoulder.y + reach.y / 2,
    z: reach.z / 2,
    rx: turn.x,
    ry: turn.y,
    rz: turn.z,
  })
  builder.solid(sphere(a.mitten), colors.fur, hand)
  const built = builder.build()

  // 右手舉起來揮：以肩膀為支點，手臂朝上、往外倒一點
  const armBuilder = createBuilder()
  armBuilder.solid(capsule(a.radius, a.length), colors.coat, { y: a.length * HALF })
  armBuilder.solid(sphere(a.mitten), colors.fur, { y: a.length })
  const armBuilt = armBuilder.build()
  const arm = new THREE.Group()
  arm.position.set(a.shoulder.x, a.shoulder.y, 0)
  arm.add(armBuilt.object)

  const object = new THREE.Group()
  object.add(built.object, arm)

  return {
    object,
    /** 每格：右手左右揮 */
    update(elapsed) {
      arm.rotation.set(0, 0, -c.wave.tilt + Math.sin(elapsed * c.wave.speed) * c.wave.angle)
    },
    dispose() {
      built.dispose()
      armBuilt.dispose()
    },
    /** 左手（拉韁繩）的位置（自己的座標），雪橇從這裡拉韁繩到馴鹿 */
    reinsHand: new THREE.Vector3(hand.x, hand.y, hand.z),
  }
}
