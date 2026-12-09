// 區域：港口 Holly Harbor（外圈東南，spec 2.2；只當裝飾）
// 港務所、兩座伸進海裡的木棧道碼頭（走得上去，入口有短柱擋車）、隨波浪上下晃的三艘船、礁石上的燈塔（夜晚會亮）、貨箱
// places.js 的 radius 讓港口靠近海邊：區域的 -Z 是海
import * as THREE from 'three'
import { outerConfig } from '../../config/outer.js'
import { styleConfig } from '../../config/style.js'
import { worldConfig } from '../../config/world.js'
import { getPlace } from '../../data/places.js'
import { createBoatGeometry } from '../buildings/boats.js'
import { addHarborOffice } from '../buildings/cabins.js'
import { createBuilder, paintStripes, placeColliders } from '../buildings/kit.js'
import { addLampPost, addSignpost } from '../buildings/outdoor.js'
import { groundHeight } from '../ground.js'
import { facingToRy, frameToWorld, placeFrame } from '../layout.js'
import { createMaterial, disposeMaterial } from '../materials.js'

const TAU = Math.PI * 2
const PIER = { board: 0.12, piling: 0.16, rope: 0.03, ropeDrop: 0.15, sides: 8, railCollider: 0.1 } // 碼頭：木板厚度、木樁粗細、繩子粗細與比樁頂低多少、碰撞物厚度
const BOLLARD = { radius: 0.2, height: 0.7, inset: 0.6, cap: 0.24, capSquash: 0.5 } // 入口的短柱：粗細、高度、離碼頭入口多遠、頂上壓扁的圓頭
const LIGHTHOUSE = {
  sides: 16,
  taper: 0.72, // 頂端半徑佔底部的比例
  stripes: 4, // 紅白條紋幾段（每段一紅一白）
  heightSegments: 16,
  gallery: { over: 0.5, height: 0.25 }, // 燈室下面的平台：比塔頂寬多少、厚度
  lamp: { radius: 0.62, height: 1.5 }, // 燈室（佔塔頂半徑的比例、公尺）
  cap: { over: 0.2, height: 1.1 },
  halo: 7, // 夜晚的光暈直徑
  rocks: [
    { a: 0.3, d: 1.5, size: 1.1 },
    { a: 2.0, d: 1.7, size: 0.9 },
    { a: 3.6, d: 1.4, size: 1.2 },
    { a: 5.0, d: 1.6, size: 0.8 },
  ], // 底部的礁石：方向（弧度）、離中心多遠、大小（都佔塔半徑的比例）
  colliderScale: 1.6, // 碰撞半徑佔塔半徑的比例（含礁石）
}
// 貨箱堆：相對堆的中心；size 是邊長
const CRATES = [
  { x: 0, z: 0, y: 0, size: 1.1, turn: 0.1 },
  { x: 1.2, z: 0.2, y: 0, size: 1.0, turn: -0.2 },
  { x: 0.5, z: 0.1, y: 1.1, size: 0.9, turn: 0.35 },
  { x: -1.1, z: -0.3, y: 0, size: 0.9, turn: 0.5 },
]
const BARRELS = [
  { x: -1.0, z: 1.2 },
  { x: -0.2, z: 1.4 },
]
const BARREL = { radius: 0.38, height: 1.0, sides: 12 }
const PILE_HALF = 2 // 貨箱堆的碰撞物半寬
const ROLL_RATE = 2 / 3 // 船左右晃比上下慢一點，兩個動作才不會同步

export function createZone() {
  const place = getPlace('harbor')
  const h = outerConfig.harbor
  const frame = placeFrame(place)
  const ground = (x, z) => {
    const w = frameToWorld(frame, x, z)
    return groundHeight(w.x, w.z)
  }

  const builder = createBuilder()
  const colliders = []
  const floors = []

  const officeAt = { x: h.office.x, z: h.office.z, ry: facingToRy(h.office.facing) }
  builder.begin(officeAt)
  colliders.push(...placeColliders(addHarborOffice(builder, h.office, place.signs.office), officeAt))
  builder.end()

  for (const pier of h.piers) {
    const result = addPier(builder, pier, h, ground)
    colliders.push(...result.colliders)
    floors.push(result.floor)
  }
  colliders.push(addLighthouse(builder, h.lighthouse, ground(h.lighthouse.x, h.lighthouse.z)))
  colliders.push(addCrates(builder, h.crates))
  colliders.push(addSignpost(builder, place.name, h.signpost))
  for (const lamp of h.lamps) colliders.push(addLampPost(builder, lamp.x, lamp.z))

  const built = builder.build()
  const boats = createBoats(h)

  const local = new THREE.Group()
  local.position.set(frame.x, 0, frame.z)
  local.rotation.y = frame.ry
  local.add(built.object, boats.object)

  return {
    object: local,
    colliders: placeColliders(colliders, frame),
    floors: placeColliders(floors, frame),
    update(dt, elapsed) {
      boats.update(elapsed)
    },
    dispose() {
      built.dispose()
      boats.dispose()
    },
  }
}

// 木棧道碼頭：從岸上往海裡（-Z）伸出去；兩側的木樁伸出甲板當欄杆、拉一條繩子；入口兩根短柱
// 地板是「伸到海上的地板」（collision.js 的 overWater），站在上面不受海邊限制；兩側和盡頭用碰撞物擋住
function addPier(builder, pier, h, ground) {
  const colors = styleConfig.outer
  const length = pier.from - pier.to
  const middle = (pier.from + pier.to) / 2
  const deckY = h.deckHeight
  builder.solid(new THREE.BoxGeometry(pier.width, PIER.board, length), colors.deck, { x: pier.x, y: deckY - PIER.board / 2, z: middle })
  const posts = Math.floor(length / h.pierPostSpacing) + 1
  const top = deckY + h.railHeight
  for (const side of [-1, 1]) {
    const x = pier.x + (side * pier.width) / 2
    for (let i = 0; i < posts; i++) {
      const z = pier.from - (length * i) / (posts - 1)
      const bottom = ground(x, z)
      builder.solid(new THREE.CylinderGeometry(PIER.piling, PIER.piling, top - bottom, PIER.sides), colors.pilings, { x, y: (top + bottom) / 2, z })
    }
    builder.solid(new THREE.CylinderGeometry(PIER.rope, PIER.rope, length, PIER.sides / 2), colors.rope, { x, y: top - PIER.ropeDrop, z: middle, rx: Math.PI / 2 })
  }
  const bollards = [-1, 1].map((side) => {
    const x = pier.x + side * (h.bollardGap / 2 + BOLLARD.radius)
    const z = pier.from - BOLLARD.inset
    builder.solid(new THREE.CylinderGeometry(BOLLARD.radius, BOLLARD.radius, BOLLARD.height, PIER.sides * 2), colors.bollard, { x, y: deckY + BOLLARD.height / 2, z })
    builder.solid(new THREE.SphereGeometry(BOLLARD.cap, PIER.sides * 2, PIER.sides), colors.bollard, { x, y: deckY + BOLLARD.height, z, sy: BOLLARD.capSquash })
    return { type: 'circle', x, z, r: BOLLARD.radius }
  })
  const rail = (side) => ({ type: 'box', x: pier.x + (side * pier.width) / 2, z: middle, halfWidth: PIER.railCollider, halfDepth: length / 2 })
  return {
    colliders: [rail(-1), rail(1), { type: 'box', x: pier.x, z: pier.to, halfWidth: pier.width / 2, halfDepth: PIER.railCollider }, ...bollards],
    floor: { type: 'box', x: pier.x, z: middle, halfWidth: pier.width / 2, halfDepth: length / 2, rotation: 0, heightBack: deckY, heightFront: deckY, overWater: true },
  }
}

// 燈塔：礁石上的紅白條紋塔、燈室（夜晚會亮）、尖頂
function addLighthouse(builder, l, y) {
  const L = LIGHTHOUSE
  const colors = styleConfig.outer
  const topRadius = l.radius * L.taper
  builder.begin({ x: l.x, y, z: l.z })
  for (const rock of L.rocks) {
    builder.solid(new THREE.DodecahedronGeometry(rock.size * l.radius), colors.rocks, {
      x: Math.sin(rock.a) * rock.d * l.radius,
      y: 0,
      z: Math.cos(rock.a) * rock.d * l.radius,
      ry: rock.a,
    })
  }
  const stripeHeight = l.height / (L.stripes * 2)
  const tower = paintStripes(new THREE.CylinderGeometry(topRadius, l.radius, l.height, L.sides, L.heightSegments), colors.lighthouseStripes, (_x, py) => (py + l.height / 2) / stripeHeight)
  builder.solid(tower, null, { y: l.height / 2 })
  const galleryRadius = topRadius + L.gallery.over
  builder.solid(new THREE.CylinderGeometry(galleryRadius, galleryRadius, L.gallery.height, L.sides), colors.lighthouseCap, { y: l.height + L.gallery.height / 2 })
  const lampRadius = topRadius * L.lamp.radius
  const lampY = l.height + L.gallery.height + L.lamp.height / 2
  builder.lamp(new THREE.CylinderGeometry(lampRadius, lampRadius, L.lamp.height, L.sides), { y: lampY })
  builder.solid(new THREE.ConeGeometry(lampRadius + L.cap.over, L.cap.height, L.sides), colors.lighthouseCap, { y: lampY + L.lamp.height / 2 + L.cap.height / 2 })
  builder.halo(0, lampY, 0, L.halo)
  builder.end()
  return { type: 'circle', x: l.x, z: l.z, r: l.radius * L.colliderScale }
}

// 貨箱和木桶
function addCrates(builder, at) {
  const colors = styleConfig.outer
  builder.begin({ x: at.x, z: at.z })
  CRATES.forEach((crate, i) => {
    builder.solid(new THREE.BoxGeometry(crate.size, crate.size, crate.size), colors.crates[i % colors.crates.length], {
      x: crate.x,
      y: crate.y + crate.size / 2,
      z: crate.z,
      ry: crate.turn,
    })
  })
  for (const barrel of BARRELS) {
    builder.solid(new THREE.CylinderGeometry(BARREL.radius, BARREL.radius, BARREL.height, BARREL.sides), colors.barrel, { x: barrel.x, y: BARREL.height / 2, z: barrel.z })
  }
  builder.end()
  return { type: 'box', x: at.x, z: at.z, halfWidth: PILE_HALF, halfDepth: PILE_HALF }
}

// 港口的船：每艘一個網格（共用材質），在海面上隨波浪上下、左右晃（每艘錯開）
function createBoats(h) {
  const material = createMaterial({ vertexColors: true })
  const group = new THREE.Group()
  const boats = h.boats.map((boat, i) => {
    const mesh = new THREE.Mesh(createBoatGeometry(boat.kind, boat.length), material)
    mesh.castShadow = true
    mesh.position.set(boat.x, worldConfig.seaLevel, boat.z)
    mesh.rotation.set(0, facingToRy(boat.facing), 0, 'YXZ')
    group.add(mesh)
    return { mesh, phase: (i / h.boats.length) * TAU }
  })
  return {
    object: group,
    update(elapsed) {
      for (const { mesh, phase } of boats) {
        const t = elapsed * h.bob.speed + phase
        mesh.position.y = worldConfig.seaLevel + Math.sin(t) * h.bob.height
        mesh.rotation.z = Math.sin(t * ROLL_RATE) * h.bob.roll
      }
    },
    dispose() {
      for (const { mesh } of boats) mesh.geometry.dispose()
      disposeMaterial(material)
    },
  }
}
