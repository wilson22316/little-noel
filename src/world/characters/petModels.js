// 自己家火爐旁的小狗小貓的外觀（roadmap 階段 5）：程式生成的四腳動物，之後可以整個換成 Blender 模型
// 只管外觀和姿勢；睡覺、被摸、玩毛線球這些行為在 src/world/activities/pets.js，只透過下面的介面操作
// 介面：createDogModel() / createCatModel() → { object（腳底在原點、面向 +Z）, update(dt, pose), dispose() }
//   pose：{ pose: 'stand'|'sit'|'lie', walk（走路速度，公尺/秒）, wag（0～1 搖尾巴）, paw（0～1 右前腳往前撥）,
//          awake（false：閉眼、頭低下來睡覺）, look（頭左右轉，弧度） }
// 骨架：身體（以身體中心為支點前後傾）、頭（脖子）、四條腿（接在身體下面）、尾巴；同一根骨頭上的零件合併成一個網格
import * as THREE from 'three'
import { characterConfig } from '../../config/characters.js'
import { mergePainted } from '../buildings/kit.js'
import { createMaterial, disposeMaterial } from '../materials.js'

const POSES = ['stand', 'sit', 'lie']
const JOINTS = ['bodyY', 'pitch', 'front', 'rear', 'head', 'tail']
const HALF = 0.5
const CHEST_FORWARD = 0.55 // 胸口淺色那塊在身體前半段的哪裡（佔半身長的比例）
const CHEST_DROP = 0.3 // 胸口往下多少（佔身體半徑的比例）
const PAW = 1.15 // 腳掌比腿粗一點（倍數）
const PAW_SIDE = 0.25 // 撥毛線球時前腳往外張開的角度（佔 motion.paw 的比例）
const COLLAR_TILT = 0.45 // 項圈跟著脖子往前傾（弧度）
const COLLAR_AT = 0.85 // 項圈在脖子支點的哪裡（佔支點位置的比例）
const INNER_EAR = 0.6 // 尖耳朵裡面淺色那塊的大小（比例）
const INNER_EAR_FORWARD = 0.25 // 往前移多少（佔耳朵半徑的比例），才看得到

export function createDogModel() {
  return createPet(characterConfig.dog)
}

export function createCatModel() {
  return createPet(characterConfig.cat)
}

function createPet(spec) {
  const seg = spec.segments
  const c = spec.colors
  const material = createMaterial({ vertexColors: true })
  const meshes = []
  const bone = (parts) => {
    const mesh = new THREE.Mesh(mergePainted(parts), material)
    mesh.castShadow = true
    meshes.push(mesh)
    return mesh
  }
  const sphere = (radius) => new THREE.SphereGeometry(radius, seg, seg / 2)
  const capsule = (radius, length) => new THREE.CapsuleGeometry(radius, Math.max(0, length - radius * 2), seg / 4, seg)

  // 身體（身體中心為原點，前面是 +Z）：膠囊、胸口淺色那塊、狗的項圈
  const b = spec.body
  const halfLength = b.length * HALF
  const bodyParts = [
    { geometry: capsule(b.radius, b.length), color: c.fur, at: { rx: Math.PI * HALF } },
    { geometry: sphere(b.chest), color: c.light, at: { y: -b.radius * CHEST_DROP, z: halfLength * CHEST_FORWARD } },
  ]
  if (spec.collar) {
    const k = spec.collar
    const at = { y: spec.neck.y * COLLAR_AT, z: spec.neck.z * COLLAR_AT }
    bodyParts.push(
      { geometry: new THREE.TorusGeometry(k.radius, k.tube, seg / 2, seg), color: c.collar, at: { ...at, rx: Math.PI * HALF - COLLAR_TILT } },
      { geometry: sphere(k.tag), color: c.tag, at: { y: at.y - k.radius, z: at.z + k.tube } },
    )
  }
  const body = new THREE.Group()
  const torso = bone(bodyParts) // 呼吸時只縮放這個網格，不影響接在身體上的頭和腳
  body.add(torso)

  // 頭：以脖子為支點低頭、左右看；嘴巴、鼻子、耳朵；眼睛另外一個網格（閉眼時壓扁）
  const h = spec.head
  const neck = new THREE.Group()
  neck.position.set(0, spec.neck.y, spec.neck.z)
  const snout = spec.snout
  const headParts = [
    { geometry: sphere(h.radius), color: c.fur, at: { y: h.y, z: h.z } },
    {
      geometry: sphere(snout.radius),
      color: c.light,
      at: { y: h.y + snout.y, z: h.z + snout.z, sz: snout.length / (snout.radius * 2) },
    },
    { geometry: sphere(spec.nose), color: c.nose, at: { y: h.y + snout.y + snout.radius * HALF, z: h.z + snout.z + snout.length * HALF } },
  ]
  const e = spec.ears
  for (const side of [-1, 1]) {
    const at = { x: side * e.x, y: h.y + e.y, z: h.z + e.z }
    if (e.type === 'floppy') {
      headParts.push({
        geometry: sphere(1),
        color: c.ears,
        at: { ...at, y: at.y - e.length * HALF, rz: side * e.tilt, sx: e.width, sy: e.length, sz: e.depth },
      })
    } else {
      const cone = { ...at, y: at.y + e.length * HALF, rz: -side * e.tilt }
      headParts.push(
        { geometry: new THREE.ConeGeometry(e.radius, e.length, seg / 2), color: c.fur, at: cone },
        {
          geometry: new THREE.ConeGeometry(e.radius * INNER_EAR, e.length * INNER_EAR, seg / 2),
          color: c.ears,
          at: { ...cone, z: cone.z + e.radius * INNER_EAR_FORWARD },
        },
      )
    }
  }
  neck.add(bone(headParts))
  const ey = spec.eyes
  const eyes = bone(
    [-1, 1].map((side) => ({ geometry: sphere(ey.radius), color: c.eyes, at: { x: side * ey.spread, z: h.z + ey.z } })),
  )
  eyes.position.y = h.y + ey.y // 閉眼時以眼睛的高度為中心壓扁
  neck.add(eyes)
  body.add(neck)

  // 四條腿：支點在身體下面，腿往下垂；腳掌用淺色
  const l = spec.leg
  const legParts = () => [
    { geometry: capsule(l.radius, l.length), color: c.fur, at: { y: -l.length * HALF } },
    { geometry: sphere(l.radius * PAW), color: c.light, at: { y: -l.length + l.radius } },
  ]
  // 順序：左前、右前、左後、右後（走路時左前和右後一起動）
  const legs = [
    { x: -l.spread, z: l.front, front: true, phase: 0 },
    { x: l.spread, z: l.front, front: true, phase: Math.PI },
    { x: -l.spread, z: l.rear, front: false, phase: Math.PI },
    { x: l.spread, z: l.rear, front: false, phase: 0 },
  ].map((leg) => {
    const pivot = new THREE.Group()
    pivot.position.set(leg.x, l.top, leg.z)
    pivot.add(bone(legParts()))
    body.add(pivot)
    return { ...leg, pivot }
  })

  // 尾巴：支點在屁股，往後伸（往上翹、左右搖由支點轉）
  const t = spec.tail
  const tail = new THREE.Group()
  tail.position.set(0, t.y, t.z)
  tail.add(bone([{ geometry: capsule(t.radius, t.length), color: c.fur, at: { z: -t.length * HALF, rx: Math.PI * HALF } }]))
  body.add(tail)

  const object = new THREE.Group()
  object.add(body)

  // 姿勢：三種姿勢的比重慢慢換過去，關節角度照比重混合
  const weights = { stand: 0, sit: 0, lie: 1 }
  const joints = {}
  let time = 0
  let stride = 0
  let wagAmount = 0
  let eyeOpen = 1
  let look = 0
  let pawAmount = 0

  function update(dt, { pose = 'lie', walk = 0, wag = 0, paw = 0, awake = true, look: lookTarget = 0 } = {}) {
    const m = spec.motion
    time += dt
    const blend = 1 - Math.exp(-m.blend * dt)
    let total = 0
    for (const name of POSES) {
      weights[name] += ((name === pose ? 1 : 0) - weights[name]) * blend
      total += weights[name]
    }
    for (const joint of JOINTS) {
      joints[joint] = POSES.reduce((sum, name) => sum + spec.poses[name][joint] * weights[name], 0) / total
    }
    wagAmount += (wag - wagAmount) * blend
    eyeOpen += ((awake ? 1 : m.eyeClosed) - eyeOpen) * blend
    look += (lookTarget - look) * blend
    pawAmount += (paw - pawAmount) * blend

    // 身體：高度、前後傾、呼吸
    body.position.y = joints.bodyY
    body.rotation.x = joints.pitch
    const breath = Math.sin(time * (awake ? m.breath.speed : m.breath.sleep)) * m.breath.amount
    torso.scale.set(1 + breath * HALF, 1 + breath, 1)

    // 腿：姿勢的角度＋走路的擺動；右前腳撥毛線球
    stride += ((walk * dt) / m.stride) * Math.PI
    const swing = walk > 0 ? m.swing * weights.stand : 0
    for (const leg of legs) {
      leg.pivot.rotation.x = (leg.front ? joints.front : joints.rear) + Math.sin(stride + leg.phase) * swing
      leg.pivot.rotation.z = 0
    }
    legs[1].pivot.rotation.x -= pawAmount * m.paw
    legs[1].pivot.rotation.z = pawAmount * m.paw * PAW_SIDE

    // 頭、眼睛、尾巴
    neck.rotation.x = joints.head + (awake ? 0 : m.sleepHead)
    neck.rotation.y = look
    eyes.scale.y = eyeOpen
    tail.rotation.x = joints.tail
    tail.rotation.y = Math.sin(time * m.wag.speed) * m.wag.angle * wagAmount + Math.sin(time * m.sway.speed) * m.sway.angle
  }
  update(0)

  return {
    object,
    update,
    dispose() {
      for (const mesh of meshes) mesh.geometry.dispose()
      disposeMaterial(material)
    },
  }
}
