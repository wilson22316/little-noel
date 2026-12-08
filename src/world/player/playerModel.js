// 玩家角色的外觀：程式生成的圓頭小人（spec 8，參考風格實驗室）
// 只管外觀和擺動手腳；移動、碰撞、鏡頭不依賴這裡，之後可以整個換成 Blender 的 .glb
// 介面：object（腳底在原點、面向 +Z）、update(dt, { speed, runAmount })
import * as THREE from 'three'
import { playerConfig } from '../../config/player.js'
import { createMaterial, disposeMaterial } from '../materials.js'

const HALF = 0.5

export function createPlayerModel() {
  const { shape: s, colors: c } = playerConfig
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
    const mitten = mesh(new THREE.SphereGeometry(s.mittenRadius, s.segments, s.segments / 2), c.mittens)
    mitten.position.y = -s.armLength
    pivot.add(arm, mitten)
    body.add(pivot)
    return pivot
  })

  // 頭、毛帽、毛球、圍巾、眼睛
  const neck = s.bodyHeight + s.neckGap
  const headY = neck + s.headRadius * s.headSink
  const head = mesh(new THREE.SphereGeometry(s.headRadius, s.segments, s.segments * 0.75), c.skin)
  head.position.y = headY
  const hatRadius = s.headRadius * s.hatScale
  const hat = mesh(new THREE.SphereGeometry(hatRadius, s.segments, s.segments / 2, 0, Math.PI * 2, 0, Math.PI * HALF), c.hat)
  hat.position.y = headY + s.headRadius * s.hatLift
  const pompom = mesh(new THREE.SphereGeometry(s.pompomRadius, s.segments / 2, s.segments / 4), c.pompom)
  pompom.position.y = hat.position.y + hatRadius
  const scarf = mesh(new THREE.TorusGeometry(s.scarfRadius, s.scarfTube, s.segments / 2, s.segments), c.scarf)
  scarf.rotation.x = Math.PI * HALF
  scarf.position.y = neck
  body.add(head, hat, pompom, scarf)
  const eyeMaterial = new THREE.MeshBasicMaterial({ color: c.eyes })
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(s.eyeRadius, s.segments / 2, s.segments / 4), eyeMaterial)
    eye.position.set(side * s.eyeSpread, headY + s.eyeLift, s.headRadius * s.eyeDepth)
    body.add(eye)
  }

  // 縮放到設定的身高（以毛球頂端為最高點）
  const naturalHeight = s.legLength + pompom.position.y + s.pompomRadius
  scaled.scale.setScalar(playerConfig.height / naturalHeight)

  let phase = 0 // 步伐的相位
  let swing = 0 // 目前的擺動幅度
  let time = 0

  /**
   * 依移動速度擺動手腳
   * @param {number} dt 秒
   * @param {{ speed: number, runAmount: number }} motion speed：公尺/秒；runAmount：0 走～1 跑
   */
  function update(dt, { speed, runAmount }) {
    const m = playerConfig.motion
    time += dt
    phase += ((speed * dt) / m.strideLength) * Math.PI
    const moving = speed > 0
    const targetSwing = moving ? m.walkSwing + (m.runSwing - m.walkSwing) * runAmount : 0
    swing += (targetSwing - swing) * (1 - Math.exp(-m.settleRate * dt))

    const angle = Math.sin(phase) * swing
    legs[0].rotation.x = angle
    legs[1].rotation.x = -angle
    arms[0].rotation.x = -angle
    arms[1].rotation.x = angle

    const bob = moving ? Math.abs(Math.cos(phase)) * m.bobHeight : Math.sin(time * m.idleBreathSpeed) * m.idleBreath
    body.position.y = s.legLength + bob / scaled.scale.y
    body.rotation.x = m.runLean * runAmount
  }

  /** 換外觀或重建前釋放資源 */
  function dispose() {
    root.traverse((child) => {
      if (!child.isMesh) return
      child.geometry.dispose()
      if (child.material === eyeMaterial) child.material.dispose()
      else disposeMaterial(child.material)
    })
  }

  return { object: root, update, dispose }
}
