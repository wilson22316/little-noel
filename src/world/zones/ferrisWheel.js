// 遊樂園的摩天輪（spec 2.2、14）：大型地標，從整座島都看得到，所以和遊樂園其他東西分開、從很遠就載入（outer.js 的 landmarkLoadDistance）
// 輪子的面朝向中心（從市區看得到整個圓）；輪框、輻條、燈泡一起轉，車廂（InstancedMesh）吊在輪框上、一直保持直立
// 階段 7（spec 18.2）：可以搭（rides/rides.js）：坐進最靠近底部的車廂，轉一圈自動下來
import * as THREE from 'three'
import { outerConfig } from '../../config/outer.js'
import { rideConfig } from '../../config/rides.js'
import { styleConfig } from '../../config/style.js'
import { getPlace } from '../../data/places.js'
import { addRod, createBuilder, fitMovingBounds, mergePainted, placeColliders } from '../buildings/kit.js'
import { groundHeight } from '../ground.js'
import { frameToWorld, placeFrame } from '../layout.js'
import { createMaterial, disposeMaterial } from '../materials.js'

const TAU = Math.PI * 2
const AXLE = { half: 1.6, radius: 0.35 } // 輪軸：兩側支架離輪子中間多遠、粗細
const RIM = { gap: 2.0, tube: 0.16, radialSegments: 8, tubularSegments: 96 } // 前後兩圈輪框的間距（車廂吊在中間）、粗細
const HUB = { radius: 0.9, sides: 16 }
const SPOKE = { width: 0.12 }
const LEG = { radius: 0.22, sides: 8 }
const PLATFORM = { width: 5, height: 0.4 } // 上下車的平台
const GONDOLA = { hanger: 0.06, roof: 0.16, roofOver: 0.15, window: 0.5, windowInset: 0.04 } // 車廂：吊桿粗細、屋頂厚度與超出多少、窗戶帶的高度與往內縮

export function createZone() {
  const place = getPlace('park')
  const w = outerConfig.park.ferrisWheel
  const colors = styleConfig.outer
  const frame = placeFrame(place)
  const world = frameToWorld(frame, w.x, w.z)
  const floor = groundHeight(world.x, world.z)

  // 不會動的部分：兩側的 A 字支架、輪軸、平台
  const base = createBuilder()
  for (const side of [-1, 1]) {
    const z = side * AXLE.half
    for (const foot of [-1, 1]) addRod(base, new THREE.Vector3(foot * w.legSpread, 0, z), new THREE.Vector3(0, w.hub, z), LEG, colors.wheelFrame)
  }
  addRod(base, new THREE.Vector3(0, w.hub, -AXLE.half), new THREE.Vector3(0, w.hub, AXLE.half), { radius: AXLE.radius, sides: HUB.sides }, colors.wheelHub)
  base.solid(new THREE.BoxGeometry(PLATFORM.width, PLATFORM.height, AXLE.half * 2), colors.darkWood, { y: PLATFORM.height / 2 })
  const baseBuilt = base.build()

  // 會轉的部分：輪框（前後兩圈）、輻條、輪軸外殼、燈泡
  const wheel = createBuilder()
  const bulbColors = styleConfig.town.bulbs
  for (const side of [-1, 1]) {
    const z = (side * RIM.gap) / 2
    wheel.solid(new THREE.TorusGeometry(w.radius, RIM.tube, RIM.radialSegments, RIM.tubularSegments), colors.wheelFrame, { z })
    for (let i = 0; i < w.spokes; i++) {
      const a = (i / w.spokes) * TAU
      wheel.solid(new THREE.BoxGeometry(SPOKE.width, w.radius, SPOKE.width), colors.wheelFrame, {
        x: (Math.cos(a) * w.radius) / 2,
        y: (Math.sin(a) * w.radius) / 2,
        z,
        rz: a - Math.PI / 2,
      })
    }
  }
  wheel.solid(new THREE.CylinderGeometry(HUB.radius, HUB.radius, RIM.gap, HUB.sides), colors.wheelHub, { rx: Math.PI / 2 })
  const front = RIM.gap / 2 + RIM.tube
  let bulb = 0
  for (let i = 0; i < w.spokes; i++) {
    const a = (i / w.spokes) * TAU
    // 吊車廂的橫桿（前後輪框之間）
    wheel.solid(new THREE.CylinderGeometry(SPOKE.width / 2, SPOKE.width / 2, RIM.gap, LEG.sides), colors.wheelFrame, {
      x: Math.cos(a) * w.radius,
      y: Math.sin(a) * w.radius,
      rx: Math.PI / 2,
    })
    for (let k = 1; k <= w.bulbsPerSpoke; k++) {
      const r = HUB.radius + ((w.radius - HUB.radius) * k) / (w.bulbsPerSpoke + 1)
      wheel.bulb(Math.cos(a) * r, Math.sin(a) * r, front, bulbColors[bulb++ % bulbColors.length])
    }
  }
  for (let i = 0; i < w.rimBulbs; i++) {
    const a = (i / w.rimBulbs) * TAU
    wheel.bulb(Math.cos(a) * w.radius, Math.sin(a) * w.radius, front, bulbColors[i % bulbColors.length])
  }
  const wheelBuilt = wheel.build()
  const pivot = new THREE.Group()
  pivot.position.y = w.hub
  pivot.add(wheelBuilt.object)

  const gondolas = createGondolas(w)
  gondolas.object.position.y = w.hub

  const site = new THREE.Group() // 摩天輪自己的座標：原點在地面上、輪子的正中間
  site.position.set(w.x, floor, w.z)
  site.add(baseBuilt.object, pivot, gondolas.object)
  const local = new THREE.Group()
  local.position.set(frame.x, 0, frame.z)
  local.rotation.y = frame.ry
  local.add(site)

  // 搭摩天輪（spec 18.2）：坐進最靠近底部的車廂，跟著轉一圈；眼睛在車廂的窗戶那一段，面向市區（摩天輪自己的 +Z）
  const r = rideConfig.ferrisWheel
  const eye = new THREE.Object3D()
  site.add(eye)
  const board = frameToWorld(frame, w.x, w.z + r.boardZ)
  let angle = 0
  let gondola = -1 // 搭的是第幾個車廂（沒人搭是 -1）
  let rideTime = 0
  const ride = {
    id: 'ferris-wheel',
    kind: 'rideWheel',
    board: { x: board.x, z: board.z, heading: -frame.ry }, // 面向摩天輪（摩天輪自己的 -Z 換成方位角）
    begin() {
      // 最靠近正下方（-90°）的車廂
      let best = Infinity
      for (let i = 0; i < w.spokes; i++) {
        const off = Math.abs(((((i / w.spokes) * TAU + angle + Math.PI / 2) % TAU) + TAU + Math.PI) % TAU - Math.PI)
        if (off < best) {
          best = off
          gondola = i
        }
      }
      rideTime = 0
    },
    seat(out) {
      const a = (gondola / w.spokes) * TAU + angle
      eye.position.set(Math.cos(a) * w.radius, w.hub + Math.sin(a) * w.radius - r.eye, 0)
      eye.getWorldPosition(out.position)
      out.heading = Math.PI - frame.ry // 摩天輪自己的 +Z 換成方位角
      out.pitch = 0
      return out
    },
    get done() {
      return rideTime >= (r.turns * TAU) / w.speed
    },
    end() {
      gondola = -1
    },
  }

  function update(elapsed) {
    angle = elapsed * w.speed
    pivot.rotation.z = angle
    gondolas.update(angle)
  }
  update(0)

  return {
    object: local,
    // 輪子下方整塊不能走進去（最低的車廂離地不高）
    colliders: placeColliders([{ type: 'box', x: w.x, z: w.z, halfWidth: w.legSpread, halfDepth: AXLE.half + w.gondola.depth / 2 }], frame),
    rides: [ride],
    update(dt, elapsed) {
      update(elapsed)
      if (gondola >= 0) rideTime += dt
    },
    dispose() {
      baseBuilt.dispose()
      wheelBuilt.dispose()
      gondolas.dispose()
    },
  }
}

// 車廂：原點在吊點；車身用每個車廂自己的顏色（instanceColor），屋頂、吊桿是固定的白色，分成兩個 InstancedMesh
function createGondolas(w) {
  const g = w.gondola
  const c = styleConfig.outer
  const top = -g.drop
  const body = mergePainted([
    { geometry: new THREE.BoxGeometry(g.width, g.height - GONDOLA.window, g.depth), at: { y: top - GONDOLA.window - (g.height - GONDOLA.window) / 2 } },
    {
      geometry: new THREE.BoxGeometry(g.width - GONDOLA.windowInset * 2, GONDOLA.window, g.depth - GONDOLA.windowInset * 2),
      color: c.gondolaRoof, // 窗戶帶（淺色，乘上車身顏色後是淡淡的同色系）
      at: { y: top - GONDOLA.window / 2 },
    },
  ])
  const roof = mergePainted([
    { geometry: new THREE.CylinderGeometry(GONDOLA.hanger, GONDOLA.hanger, g.drop, LEG.sides), color: c.gondolaRoof, at: { y: top / 2 } },
    { geometry: new THREE.BoxGeometry(g.width + GONDOLA.roofOver * 2, GONDOLA.roof, g.depth + GONDOLA.roofOver * 2), color: c.gondolaRoof, at: { y: top + GONDOLA.roof / 2 } },
  ])
  const material = createMaterial({ vertexColors: true })
  const group = new THREE.Group()
  const meshes = [body, roof].map((geometry) => {
    const mesh = new THREE.InstancedMesh(geometry, material, w.spokes)
    mesh.castShadow = true
    group.add(mesh)
    return mesh
  })
  const tint = new THREE.Color()
  for (let i = 0; i < w.spokes; i++) meshes[0].setColorAt(i, tint.set(c.gondolas[i % c.gondolas.length]))
  const matrix = new THREE.Matrix4()
  function update(angle) {
    for (let i = 0; i < w.spokes; i++) {
      const a = (i / w.spokes) * TAU + angle
      matrix.makeTranslation(Math.cos(a) * w.radius, Math.sin(a) * w.radius, 0)
      for (const mesh of meshes) mesh.setMatrixAt(i, matrix)
    }
    for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true
  }
  // 車廂平均分布在整圈上：包圍球再放大一個車廂的大小，轉到哪裡都在球裡
  update(0)
  for (const mesh of meshes) fitMovingBounds(mesh, g.height)

  return {
    object: group,
    update,
    dispose() {
      body.dispose()
      roof.dispose()
      disposeMaterial(material)
    },
  }
}
