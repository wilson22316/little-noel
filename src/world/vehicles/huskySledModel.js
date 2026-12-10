// 哈士奇雪橇的外觀（交通工具，roadmap 階段 4）：木頭雪橇（前端捲起的滑板、鋪著紅布的床、後面的把手）、拉繩、兩對哈士奇
// 只管外觀；駕駛、碰撞在 vehicles.js，之後可以整個換成 Blender 模型（roadmap 階段 6）
// 介面同 vehicles.js 的說明：{ object（原點在地面中間、正面朝 +Z）, seat, pose, update(dt, { elapsed, intensity, cheer }), dispose() }
// cheer（階段 7）：被點到的反應進度（0 沒事、0～1）：狗跳一下、左右扭一扭
// 玩家站在雪橇後面的滑板上（pose: 'stand'）；狗用 InstancedMesh：背上的毛（每隻不同顏色）和白色的臉、肚子、腳分成兩個
import * as THREE from 'three'
import { rideConfig } from '../../config/rides.js'
import { vehicleConfig } from '../../config/vehicles.js'
import { addRod, createBuilder, fitMovingBounds, mergePainted } from '../buildings/kit.js'
import { createMaterial, disposeMaterial } from '../materials.js'

const SIDES = 8
// 雪橇的細部（公尺）
const RUNNER = { inset: 0.08, radius: 0.035, curl: 0.28, tail: 0.45 } // 滑板：離側邊多遠、粗細、前端捲起多大、往後伸出多長（站人的地方）
const BED = { height: 0.32, thickness: 0.05, post: 0.04, posts: 3 } // 床：離地多高、厚度、支柱粗細與每邊幾根
const RAIL = { height: 0.28, radius: 0.025 } // 床兩側的欄杆
const HANDLE = { height: 1.05, radius: 0.03, back: 0.05 } // 後面的把手：多高、在床後端再往後多少
const STAND = { y: 0.06 } // 人站的高度（滑板上面）
const GANGLINE = { radius: 0.02, height: 0.35 } // 拉繩：粗細、離地多高
// 狗（以身長 1 為準，最後乘上設定的身長）：原點在腳底中間、面向 +Z
const DOG = {
  body: { radius: 0.17, length: 0.62, y: 0.42 },
  chest: { radius: 0.15, y: 0.39, z: 0.2 },
  head: { radius: 0.13, y: 0.64, z: 0.42 },
  snout: { radius: 0.06, length: 0.16, y: 0.6, z: 0.56 },
  ear: { radius: 0.045, length: 0.12, x: 0.07, y: 0.77, z: 0.4, tilt: 0.25 },
  eye: { radius: 0.018, x: 0.055, y: 0.68, z: 0.53 },
  leg: { radius: 0.05, length: 0.3, x: 0.08, z: 0.22, tilt: 0.3 },
  tail: { radius: 0.05, length: 0.3, y: 0.6, z: -0.36, tilt: -0.7 },
  harness: { radius: 0.15, tube: 0.025, y: 0.44, z: 0.12 },
  segments: { cap: 3, radial: 10 },
}

export function createHuskySledModel() {
  const m = vehicleConfig.sled.model
  const c = m.colors
  const L = m.length
  const W = m.width
  const builder = createBuilder()
  const back = -L / 2

  // 滑板：兩條，前端往上捲、後端往後伸出來給人站
  const runnerX = W / 2 - RUNNER.inset
  for (const side of [-1, 1]) {
    const x = side * runnerX
    const path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(x, 0, back - RUNNER.tail),
      new THREE.Vector3(x, 0, L / 2 - RUNNER.curl),
      new THREE.Vector3(x, RUNNER.curl / 2, L / 2),
      new THREE.Vector3(x, RUNNER.curl * 1.5, L / 2 - RUNNER.curl / 2),
    ])
    builder.solid(new THREE.TubeGeometry(path, SIDES * 4, RUNNER.radius, SIDES / 2), c.runner)
    for (let i = 0; i < BED.posts; i++) {
      const z = back + (L * (i + 1)) / (BED.posts + 1)
      builder.solid(new THREE.BoxGeometry(BED.post, BED.height, BED.post), c.wood, { x, y: BED.height / 2, z })
    }
  }
  // 床：木板＋紅布，兩側欄杆
  builder.solid(new THREE.BoxGeometry(W, BED.thickness, L * (3 / 4)), c.wood, { y: BED.height, z: back + (L * 3) / 8 })
  builder.solid(new THREE.BoxGeometry(W - RAIL.radius * 4, BED.thickness, L * (1 / 2)), c.basket, { y: BED.height + BED.thickness, z: back + L / 4 + RAIL.radius })
  for (const side of [-1, 1]) {
    const x = side * (W / 2)
    const railFront = back + (L * 3) / 4
    addRod(builder, new THREE.Vector3(x, BED.height + RAIL.height, back), new THREE.Vector3(x, BED.height + RAIL.height, railFront), RAIL, c.wood)
    for (const z of [back, railFront]) addRod(builder, new THREE.Vector3(x, BED.height, z), new THREE.Vector3(x, BED.height + RAIL.height, z), RAIL, c.wood)
    // 把手：從滑板後端立起來
    addRod(builder, new THREE.Vector3(side * runnerX, 0, back - HANDLE.back), new THREE.Vector3(side * runnerX, HANDLE.height, back - HANDLE.back), HANDLE, c.wood)
  }
  addRod(builder, new THREE.Vector3(-runnerX, HANDLE.height, back - HANDLE.back), new THREE.Vector3(runnerX, HANDLE.height, back - HANDLE.back), HANDLE, c.wood)

  // 狗的位置；拉繩從雪橇前面拉到最前面那對狗，每隻狗一條短繩接到拉繩
  const d = m.dogs
  const dogs = []
  for (let pair = 0; pair < d.pairs; pair++) {
    const z = L / 2 + d.ahead + d.length / 2 + pair * d.spacing
    for (const side of [-1, 1]) dogs.push({ x: (side * d.gap) / 2, z, phase: dogs.length * (Math.PI / 2) + pair })
  }
  const leadZ = L / 2 + d.ahead + (d.pairs - 1) * d.spacing + d.length / 2
  addRod(builder, new THREE.Vector3(0, GANGLINE.height, L / 2), new THREE.Vector3(0, GANGLINE.height, leadZ), GANGLINE, c.rope)
  for (const dog of dogs) {
    addRod(builder, new THREE.Vector3(0, GANGLINE.height, dog.z - d.length / 2), new THREE.Vector3(dog.x, DOG.harness.y * d.length, dog.z), GANGLINE, c.rope)
  }
  const built = builder.build()

  // 狗：毛（每隻自己的顏色）＋白色和其他固定顏色的部分
  const { fur, white } = createDogGeometries(d.length, c)
  const material = createMaterial({ vertexColors: true })
  const meshes = [fur, white].map((geometry) => {
    const mesh = new THREE.InstancedMesh(geometry, material, dogs.length)
    mesh.castShadow = true
    return mesh
  })
  const tint = new THREE.Color()
  dogs.forEach((_, i) => meshes[0].setColorAt(i, tint.set(c.fur[i % c.fur.length])))

  const object = new THREE.Group()
  object.add(built.object, ...meshes)
  const dummy = new THREE.Object3D()

  const h = rideConfig.clicks.husky
  function update(dt, { elapsed, intensity, cheer = 0 }) {
    const hop = cheer > 0 ? Math.abs(Math.sin(cheer * h.hops * Math.PI)) * h.hop : 0
    const wiggle = cheer > 0 ? Math.sin(cheer * h.wiggleSpeed) * h.wiggle * (1 - cheer) : 0
    dogs.forEach((dog, i) => {
      const t = elapsed * d.bobSpeed + dog.phase
      dummy.position.set(dog.x, Math.abs(Math.sin(t)) * d.bob * intensity + hop, dog.z)
      dummy.rotation.set(Math.cos(t) * d.bob * intensity, wiggle * (i % 2 ? 1 : -1), 0) // 跑步時前後點頭；被點到時左右扭（相鄰的反方向）
      dummy.updateMatrix()
      for (const mesh of meshes) mesh.setMatrixAt(i, dummy.matrix)
    })
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true
  }
  update(0, { elapsed: 0, intensity: 0 })
  for (const mesh of meshes) fitMovingBounds(mesh, d.bob * 2 + h.hop) // 跑步時上下跳＋前後點頭，都不超過 bob 的兩倍；再加上被點到時跳的高度

  return {
    object,
    seat: new THREE.Vector3(0, STAND.y, back - RUNNER.tail / 2),
    pose: 'stand',
    update,
    dispose() {
      built.dispose()
      fur.dispose()
      white.dispose()
      disposeMaterial(material)
    },
  }
}

// 哈士奇：背上的毛（白色＝直接用 instanceColor）和白色的臉、肚子、腳（固定顏色）分成兩個幾何
function createDogGeometries(size, c) {
  const k = size
  const s = DOG.segments
  const sphere = (part) => new THREE.SphereGeometry(part.radius * k, s.radial, s.radial / 2)
  const capsule = (part) => new THREE.CapsuleGeometry(part.radius * k, part.length * k, s.cap, s.radial)
  const at = (part, extra = {}) => ({ x: (part.x ?? 0) * k, y: (part.y ?? 0) * k, z: (part.z ?? 0) * k, ...extra })
  const fur = mergePainted([
    { geometry: capsule(DOG.body), at: at(DOG.body, { rx: Math.PI / 2 }) },
    { geometry: sphere(DOG.head), at: at(DOG.head, { sy: 0.9 }) },
    { geometry: capsule(DOG.tail), at: at(DOG.tail, { rx: DOG.tail.tilt }) },
    ...[-1, 1].map((side) => ({
      geometry: new THREE.ConeGeometry(DOG.ear.radius * k, DOG.ear.length * k, s.radial / 2),
      at: at({ ...DOG.ear, x: side * DOG.ear.x }, { rz: -side * DOG.ear.tilt }),
    })),
  ])
  const legs = []
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      legs.push({
        geometry: capsule(DOG.leg),
        color: c.white,
        at: at({ x: side * DOG.leg.x, y: (DOG.leg.length / 2 + DOG.leg.radius) * (1 - DOG.leg.tilt / 2), z: end * DOG.leg.z }, { rx: end * DOG.leg.tilt }),
      })
    }
  }
  const white = mergePainted([
    { geometry: sphere(DOG.chest), color: c.white, at: at(DOG.chest) },
    { geometry: new THREE.CapsuleGeometry(DOG.snout.radius * k, DOG.snout.length * k, s.cap, s.radial), color: c.white, at: at(DOG.snout, { rx: Math.PI / 2 }) },
    ...[-1, 1].map((side) => ({ geometry: sphere(DOG.eye), color: c.eye, at: at({ ...DOG.eye, x: side * DOG.eye.x }) })),
    { geometry: new THREE.TorusGeometry(DOG.harness.radius * k, DOG.harness.tube * k, s.cap * 2, s.radial * 2), color: c.harness, at: at(DOG.harness) },
    ...legs,
  ])
  return { fur, white }
}
