// 玩家角色的外觀：程式生成的圓頭小人（spec 8，參考風格實驗室），可以換裝成聖誕老人
// 只管外觀和擺動手腳；移動、碰撞、鏡頭不依賴這裡，之後可以整個換成 Blender 的 .glb
// 介面：createPlayerModel(outfit) → { object（腳底在原點、面向 +Z）, update(dt, { speed, runAmount, pose?, holding? }), dispose(),
//   hipHeight, anchors: { hands, back } }
// anchors：拿著的東西掛在這裡（階段 5：信、禮物抱在胸前，禮物袋背在背上），單位是公尺、跟著身體擺動
import * as THREE from 'three'
import { playerConfig } from '../../config/player.js'
import { createMaterial, disposeMaterial } from '../materials.js'

const HALF = 0.5

/**
 * @param {string} [outfitId] player.js 的 outfits 裡的哪一套（winter／santa）；不認得就穿預設那套
 */
export function createPlayerModel(outfitId = playerConfig.defaultOutfit) {
  const s = playerConfig.shape
  const outfit = playerConfig.outfits[outfitId] ?? playerConfig.outfits[playerConfig.defaultOutfit]
  const c = outfit.colors
  const root = new THREE.Group()
  const scaled = new THREE.Group() // 縮放到設定的身高
  const body = new THREE.Group() // 臀部以上（以臀部為支點上下彈跳、前傾）
  body.position.y = s.legLength
  scaled.add(body)
  root.add(scaled)

  const mesh = (geometry, color) => {
    const m = new THREE.Mesh(geometry, createMaterial({ color }))
    m.castShadow = true
    return m
  }
  const capsule = (radius, totalLength) =>
    new THREE.CapsuleGeometry(radius, Math.max(0, totalLength - radius * 2), s.segments / 4, s.segments)
  const sphere = (radius) => new THREE.SphereGeometry(radius, s.segments, s.segments / 2)
  const ring = (radius, tube) => new THREE.TorusGeometry(radius, tube, s.segments / 2, s.segments)

  // 腿：以臀部為支點擺動
  const legs = [-1, 1].map((side) => {
    const pivot = new THREE.Group()
    pivot.position.set(side * s.hipSpread, s.legLength, 0)
    const leg = mesh(capsule(s.legRadius, s.legLength), c.legs)
    leg.position.y = -s.legLength * HALF
    pivot.add(leg)
    scaled.add(pivot)
    return pivot
  })

  // 身體（以下的高度都從臀部算起）
  const torso = mesh(new THREE.CapsuleGeometry(s.bodyRadius, s.bodyLength, s.segments / 4, s.segments), c.coat)
  torso.position.y = s.bodyHeight * HALF + s.bodyLift
  body.add(torso)

  // 手臂：以肩膀為支點擺動，末端是手套
  const arms = [-1, 1].map((side) => {
    const pivot = new THREE.Group()
    pivot.position.set(side * s.shoulderSpread, s.shoulderHeight - s.legLength, 0)
    pivot.rotation.z = side * s.armTilt
    const arm = mesh(capsule(s.armRadius, s.armLength), c.coat)
    arm.position.y = -s.armLength * HALF
    const mitten = mesh(sphere(s.mittenRadius), c.mittens)
    mitten.position.y = -s.armLength
    pivot.add(arm, mitten)
    body.add(pivot)
    return pivot
  })

  // 頭、圍巾（聖誕老人是白毛領）、眼睛
  const neck = s.bodyHeight + s.neckGap
  const headY = neck + s.headRadius * s.headSink
  const head = mesh(new THREE.SphereGeometry(s.headRadius, s.segments, s.segments * 0.75), c.skin)
  head.position.y = headY
  const scarf = mesh(ring(s.scarfRadius, s.scarfTube), c.scarf)
  scarf.rotation.x = Math.PI * HALF
  scarf.position.y = neck
  body.add(head, scarf)
  const eyeMaterial = new THREE.MeshBasicMaterial({ color: c.eyes })
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(s.eyeRadius, s.segments / 2, s.segments / 4), eyeMaterial)
    eye.position.set(side * s.eyeSpread, headY + s.eyeLift, s.headRadius * s.eyeDepth)
    body.add(eye)
  }

  // 帽子
  if (outfit.hat === 'santa') addSantaHat(body, mesh, sphere, ring, headY, c)
  else addBeanie(body, mesh, sphere, headY, c)
  if (outfit.beard) addBeard(body, mesh, sphere, headY, c)
  if (outfit.belt) addBelt(body, mesh, ring, c)

  // 縮放到設定的身高：以冬裝毛帽的毛球頂端為最高點，換裝時身體大小不變
  const naturalHeight = s.legLength + headY + s.headRadius * (s.hatLift + s.hatScale) + s.pompomRadius
  scaled.scale.setScalar(playerConfig.height / naturalHeight)

  // 拿東西的位置：抵銷縮放，掛上去的東西用公尺
  const carry = playerConfig.carry
  const anchors = { hands: new THREE.Group(), back: new THREE.Group() }
  anchors.hands.position.set(0, carry.hands.y, carry.hands.z)
  anchors.back.position.set(0, carry.back.y, carry.back.z)
  for (const anchor of Object.values(anchors)) {
    anchor.scale.setScalar(1 / scaled.scale.x)
    body.add(anchor)
  }

  let phase = 0 // 步伐的相位
  let swing = 0 // 目前的擺動幅度
  let time = 0

  /**
   * 依移動速度擺動手腳
   * @param {number} dt 秒
   * @param {{ speed: number, runAmount: number, pose?: string, holding?: boolean }} motion speed：公尺/秒；runAmount：0 走～1 跑；
   *   pose：騎交通工具時的姿勢（'sit' 坐著、'stand' 站著握把手），沒給就是走路；holding：兩手抱著東西（手不擺動）
   */
  function update(dt, { speed, runAmount, pose, holding = false }) {
    const m = playerConfig.motion
    time += dt
    if (pose) {
      const sitting = pose === 'sit'
      const breath = Math.sin(time * m.idleBreathSpeed) * m.idleBreath
      for (const leg of legs) leg.rotation.x = sitting ? m.ride.sitLegs : 0
      for (const arm of arms) arm.rotation.x = sitting ? m.ride.sitArms : m.ride.standArms
      body.position.y = s.legLength + breath / scaled.scale.y
      body.rotation.x = 0
      swing = 0
      return
    }
    phase += ((speed * dt) / m.strideLength) * Math.PI
    const moving = speed > 0
    const targetSwing = moving ? m.walkSwing + (m.runSwing - m.walkSwing) * runAmount : 0
    swing += (targetSwing - swing) * (1 - Math.exp(-m.settleRate * dt))

    const angle = Math.sin(phase) * swing
    legs[0].rotation.x = angle
    legs[1].rotation.x = -angle
    arms[0].rotation.x = holding ? -carry.arms : -angle
    arms[1].rotation.x = holding ? -carry.arms : angle

    const bob = moving ? Math.abs(Math.cos(phase)) * m.bobHeight : Math.sin(time * m.idleBreathSpeed) * m.idleBreath
    body.position.y = s.legLength + bob / scaled.scale.y
    body.rotation.x = m.runLean * runAmount
  }

  /** 換外觀或重建前釋放資源 */
  function dispose() {
    for (const anchor of Object.values(anchors)) anchor.clear() // 拿著的東西不是外觀的一部分：先拿下來（由拿的人釋放）
    root.traverse((child) => {
      if (!child.isMesh) return
      child.geometry.dispose()
      if (child.material === eyeMaterial) child.material.dispose()
      else disposeMaterial(child.material)
    })
  }

  return {
    object: root,
    update,
    dispose,
    /** 髖部離腳底多高（公尺）：坐上交通工具時，髖部對齊座位 */
    hipHeight: s.legLength * scaled.scale.y,
    anchors,
  }
}

// 冬裝的毛帽：半球形、頂端一顆毛球
function addBeanie(body, mesh, sphere, headY, c) {
  const s = playerConfig.shape
  const hatRadius = s.headRadius * s.hatScale
  const hat = mesh(new THREE.SphereGeometry(hatRadius, s.segments, s.segments / 2, 0, Math.PI * 2, 0, Math.PI * HALF), c.hat)
  hat.position.y = headY + s.headRadius * s.hatLift
  const pompom = mesh(sphere(s.pompomRadius), c.pompom)
  pompom.position.y = hat.position.y + hatRadius
  body.add(hat, pompom)
}

// 聖誕老人的尖帽：白色帽緣、往後倒的紅色圓錐、帽尖的白毛球
function addSantaHat(body, mesh, sphere, ring, headY, c) {
  const s = playerConfig.shape
  const santa = s.santa
  const brimY = headY + s.headRadius * santa.brimLift
  const brim = mesh(ring(santa.brimRadius, santa.brimTube), c.fur)
  brim.rotation.x = Math.PI * HALF
  brim.position.y = brimY
  const pivot = new THREE.Group() // 以帽緣中心為支點往後倒
  pivot.position.y = brimY
  pivot.rotation.x = -santa.hatTilt
  const cone = mesh(new THREE.ConeGeometry(santa.hatRadius, santa.hatHeight, s.segments), c.hat)
  cone.position.y = santa.hatHeight * HALF
  const tip = mesh(sphere(santa.tipRadius), c.pompom)
  tip.position.y = santa.hatHeight
  pivot.add(cone, tip)
  body.add(brim, pivot)
}

// 白鬍子、八字鬍、紅鼻子
function addBeard(body, mesh, sphere, headY, c) {
  const { beard, mustache, nose } = playerConfig.shape.santa
  const chin = mesh(sphere(1), c.beard)
  chin.scale.set(beard.x, beard.y, beard.z)
  chin.position.set(0, headY - beard.drop, beard.out)
  body.add(chin)
  for (const side of [-1, 1]) {
    const tuft = mesh(sphere(mustache.radius), c.beard)
    tuft.scale.set(mustache.stretch, mustache.flatten, 1)
    tuft.position.set(side * mustache.spread, headY - mustache.drop, mustache.out)
    body.add(tuft)
  }
  const tip = mesh(sphere(nose.radius), c.nose)
  tip.position.set(0, headY - nose.drop, nose.out)
  body.add(tip)
}

// 黑腰帶、金扣環、衣襬的白毛
function addBelt(body, mesh, ring, c) {
  const s = playerConfig.shape
  const { belt, buckle, hem } = s.santa
  const band = mesh(new THREE.CylinderGeometry(s.bodyRadius + belt.proud, s.bodyRadius + belt.proud, belt.height, s.segments), c.belt)
  band.position.y = belt.y
  const clasp = mesh(new THREE.BoxGeometry(buckle.width, buckle.height, buckle.depth), c.buckle)
  clasp.position.set(0, belt.y, s.bodyRadius + belt.proud)
  const trim = mesh(ring(hem.radius, hem.tube), c.fur)
  trim.rotation.x = Math.PI * HALF
  trim.position.y = hem.y
  body.add(band, clasp, trim)
}
