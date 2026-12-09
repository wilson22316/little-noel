// 復古小紅車的外觀（交通工具，roadmap 階段 4）：窄車身、露在外面的輪子和輪拱、圓圓的車頭、開放式座位、擋風玻璃、會亮的車燈、花圈
// 只管外觀；駕駛、碰撞在 vehicles.js，之後可以整個換成 Blender 模型（roadmap 階段 6）
// 介面同 vehicles.js 的說明：{ object（原點在地面中間、正面朝 +Z）, seat, pose, update(dt, { speed, steer }), dispose() }
// 外觀的 +X 是車子的左邊：駕駛座在左邊
import * as THREE from 'three'
import { vehicleConfig } from '../../config/vehicles.js'
import { createBuilder, mergePainted } from '../buildings/kit.js'
import { createMaterial, disposeMaterial } from '../materials.js'

const TAU = Math.PI * 2
const SIDES = 16
// 細部比例：寬度佔車寬 W、長度佔車長 L、高度的單位是輪子半徑 R（另外註明公尺的除外）
const BODY = { width: 0.7, lift: 0.75, height: 1.5, rear: 0.62 } // 後半段（座位、後車廂）：寬、底部離地、高、佔車長
const HOOD = { width: 0.6, height: 1.4, nose: 0.3 } // 車頭：寬、高；nose 是前端圓弧的深度（公尺）
const WHEEL = { x: 0.43, front: 0.31, back: -0.3, width: 0.15, hub: 0.45, sides: 18 } // 輪子：左右、前後、寬、輪框（R）
const FENDER = { width: 0.2, over: 1.15 } // 輪拱：寬、半徑是輪子的幾倍
const SEAT = { x: 0.17, z: -0.12, depth: 0.16, width: 0.6, height: 0.9, cushion: 0.12, back: 1.2 } // 座椅：駕駛座離中線、位置、深、寬、坐墊頂端高度（R，從車身底部）、坐墊厚（公尺）、椅背高（R）
const TUB = { wall: 0.06, gap: 0.05 } // 座艙（公尺）：兩側車身的厚度、椅背後面留多少空隙
const WINDSHIELD = { z: 0.12, width: 0.62, height: 1.1, tilt: 0.3, frame: 0.03 } // 擋風玻璃：位置、寬、高（R）、往後斜（弧度）、框粗細（公尺）
const STEERING = { radius: 0.16, tube: 0.025, tilt: 1.1, back: 0.35 } // 方向盤（公尺）：大小、斜度、在擋風玻璃後面多遠
const LIGHT = { radius: 0.11, spread: 0.6, height: 0.65, halo: 2 } // 車燈：大小（公尺）、離中線（佔車頭半寬）、高度（佔車頭高）、光暈直徑
const BUMPER = { width: 0.8, height: 0.1, depth: 0.1, y: 0.95 } // 保險桿：寬、高、深（公尺）、高度（R）
const WREATH = { radius: 0.17, tube: 0.05, segments: 16 }
const HUB_PROUD = 0.01 // 輪框比輪胎凸出一點點，才不會閃爍

export function createRedCarModel() {
  const m = vehicleConfig.car.model
  const c = m.colors
  const L = m.length
  const W = m.width
  const R = m.wheelRadius
  const builder = createBuilder()
  const bottom = BODY.lift * R
  const front = L / 2

  // 車身後半段（從車尾到 split）：後車廂是實心的，前面是開放的座艙（兩側車身＋底板）
  const split = -L / 2 + L * BODY.rear
  const bodyHeight = BODY.height * R
  const bodyWidth = W * BODY.width
  const bodyY = bottom + bodyHeight / 2
  const seatTop = bottom + SEAT.height * R
  const seatZ = L * SEAT.z
  const seatDepth = L * SEAT.depth
  const cockpitBack = seatZ - seatDepth / 2 - SEAT.cushion - TUB.gap
  builder.solid(new THREE.BoxGeometry(bodyWidth, bodyHeight, cockpitBack + L / 2), c.body, { y: bodyY, z: (cockpitBack - L / 2) / 2 })
  for (const side of [-1, 1]) {
    builder.solid(new THREE.BoxGeometry(TUB.wall, bodyHeight, split - cockpitBack), c.body, { x: side * (bodyWidth / 2 - TUB.wall / 2), y: bodyY, z: (split + cockpitBack) / 2 })
  }
  const floorTop = seatTop - SEAT.cushion
  builder.solid(new THREE.BoxGeometry(bodyWidth, floorTop - bottom, split - cockpitBack), c.body, { y: (bottom + floorTop) / 2, z: (split + cockpitBack) / 2 })

  // 車頭：從 split 到前端，前端是橢圓的半圓柱
  const hoodHeight = HOOD.height * R
  const hoodHalf = (W * HOOD.width) / 2
  const noseStart = front - HOOD.nose
  builder.solid(new THREE.BoxGeometry(hoodHalf * 2, hoodHeight, noseStart - split), c.body, { y: bottom + hoodHeight / 2, z: (split + noseStart) / 2 })
  builder.solid(new THREE.CylinderGeometry(hoodHalf, hoodHalf, hoodHeight, SIDES, 1, false, -Math.PI / 2, Math.PI), c.body, {
    y: bottom + hoodHeight / 2,
    z: noseStart,
    sz: HOOD.nose / hoodHalf,
  })

  // 輪拱：每個輪子上面半個圓柱（軸沿 X）
  const wheelX = W * WHEEL.x
  const fenderRadius = R * FENDER.over
  const wheelZs = [L * WHEEL.front, L * WHEEL.back]
  for (const z of wheelZs) {
    for (const side of [-1, 1]) {
      builder.solid(new THREE.CylinderGeometry(fenderRadius, fenderRadius, W * FENDER.width, SIDES, 1, false, 0, Math.PI), c.body, { x: side * wheelX, y: R, z, rz: Math.PI / 2 })
    }
  }

  // 座椅（兩人座的長椅）：坐墊放在底板上
  builder.solid(new THREE.BoxGeometry(W * SEAT.width, SEAT.cushion, seatDepth), c.seat, { y: seatTop - SEAT.cushion / 2, z: seatZ })
  builder.solid(new THREE.BoxGeometry(W * SEAT.width, SEAT.back * R, SEAT.cushion), c.seat, { y: seatTop + (SEAT.back * R) / 2, z: seatZ - seatDepth / 2 })

  // 擋風玻璃（往後斜、兩面都畫）、框、方向盤
  const shieldZ = L * WINDSHIELD.z
  const shieldBase = bottom + hoodHeight
  const shieldHeight = WINDSHIELD.height * R
  const shieldWidth = W * WINDSHIELD.width
  builder.begin({ y: shieldBase, z: shieldZ, rx: -WINDSHIELD.tilt })
  for (const turn of [0, Math.PI]) builder.pane(new THREE.PlaneGeometry(shieldWidth, shieldHeight), { y: shieldHeight / 2, ry: turn })
  builder.solid(new THREE.BoxGeometry(shieldWidth + WINDSHIELD.frame * 2, WINDSHIELD.frame, WINDSHIELD.frame), c.frame, { y: shieldHeight })
  for (const side of [-1, 1]) {
    builder.solid(new THREE.BoxGeometry(WINDSHIELD.frame, shieldHeight, WINDSHIELD.frame), c.frame, { x: (side * shieldWidth) / 2, y: shieldHeight / 2 })
  }
  builder.end()
  builder.solid(new THREE.TorusGeometry(STEERING.radius, STEERING.tube, SIDES / 4, SIDES), c.frame, {
    x: W * SEAT.x,
    y: shieldBase + STEERING.radius,
    z: shieldZ - STEERING.back,
    rx: STEERING.tilt,
  })

  // 車燈（夜晚會亮）：貼在車頭的圓弧上
  const lightX = hoodHalf * LIGHT.spread
  const lightZ = noseStart + HOOD.nose * Math.sqrt(1 - LIGHT.spread ** 2)
  const lightY = bottom + hoodHeight * LIGHT.height
  for (const side of [-1, 1]) {
    builder.lamp(new THREE.SphereGeometry(LIGHT.radius, SIDES / 2, SIDES / 4), { x: side * lightX, y: lightY, z: lightZ })
    builder.halo(side * lightX, lightY, lightZ + LIGHT.radius, LIGHT.halo)
  }
  // 前後保險桿、水箱罩上的花圈
  for (const end of [-1, 1]) {
    builder.solid(new THREE.BoxGeometry(W * BUMPER.width, BUMPER.height, BUMPER.depth), c.trim, { y: BUMPER.y * R, z: end * (front + BUMPER.depth / 2) })
  }
  const wreathY = bottom + hoodHeight / 2
  builder.solid(new THREE.TorusGeometry(WREATH.radius, WREATH.tube, WREATH.segments / 2, WREATH.segments), c.wreath, { y: wreathY, z: front + WREATH.tube })
  builder.solid(new THREE.SphereGeometry(WREATH.tube * 2, WREATH.segments / 2, WREATH.segments / 4), c.bow, { y: wreathY - WREATH.radius, z: front + WREATH.tube * 2 })
  const built = builder.build()

  // 輪子：四個一起用一個 InstancedMesh；會轉、前輪會打方向
  const wheelWidth = W * WHEEL.width
  const wheelGeometry = mergePainted([
    { geometry: new THREE.CylinderGeometry(R, R, wheelWidth, WHEEL.sides), color: c.tire, at: { rz: Math.PI / 2 } },
    { geometry: new THREE.CylinderGeometry(R * WHEEL.hub, R * WHEEL.hub, wheelWidth + HUB_PROUD * 2, WHEEL.sides / 2), color: c.trim, at: { rz: Math.PI / 2 } },
  ])
  const wheelMaterial = createMaterial({ vertexColors: true })
  const spots = wheelZs.flatMap((z) => [-1, 1].map((side) => ({ x: side * wheelX, z, front: z > 0 })))
  const wheels = new THREE.InstancedMesh(wheelGeometry, wheelMaterial, spots.length)
  wheels.castShadow = true

  const object = new THREE.Group()
  object.add(built.object, wheels)
  const dummy = new THREE.Object3D()
  dummy.rotation.order = 'YXZ'
  let spin = 0

  function update(dt, { speed, steer }) {
    spin = (spin + (speed * dt) / R) % TAU
    spots.forEach((spot, i) => {
      dummy.position.set(spot.x, R, spot.z)
      dummy.rotation.set(spin, spot.front ? -steer * m.maxWheelTurn : 0, 0) // 往右打（steer > 0）：輪子轉向車子的右邊（外觀的 -X）
      dummy.updateMatrix()
      wheels.setMatrixAt(i, dummy.matrix)
    })
    wheels.instanceMatrix.needsUpdate = true
  }
  update(0, { speed: 0, steer: 0 })
  wheels.computeBoundingSphere()

  return {
    object,
    seat: new THREE.Vector3(W * SEAT.x, seatTop, seatZ),
    pose: 'sit',
    update,
    dispose() {
      built.dispose()
      wheelGeometry.dispose()
      disposeMaterial(wheelMaterial)
    },
  }
}
