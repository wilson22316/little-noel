// 區域：湖邊小屋與結冰的湖 Frosty Lake Cabin（外圈西南，spec 2.2）
// 結冰的湖（地形凹下去、冰面走得上去，ground.js）、原木小屋（只有外觀，enterable 維持 false）、木頭碼頭（走得上去）、
// 結凍在冰裡的划艇、火堆（夜晚會亮、火焰會晃）、路牌；哈士奇雪橇停在這裡（交通工具在 vehicles/）
import * as THREE from 'three'
import { outerConfig } from '../../config/outer.js'
import { styleConfig } from '../../config/style.js'
import { getPlace } from '../../data/places.js'
import { createBoatGeometry } from '../buildings/boats.js'
import { addLogCabin } from '../buildings/cabins.js'
import { createBuilder, mergePainted, placeColliders } from '../buildings/kit.js'
import { addBench, addSignpost } from '../buildings/outdoor.js'
import { groundHeight } from '../ground.js'
import { facingToRy, frameToWorld, placeFrame } from '../layout.js'
import { createGroundGlow, createNightMaterial, releaseNight } from '../nightGlow.js'

const TAU = Math.PI * 2
const ICE = { lift: 0.03, segments: 64 } // 冰面浮在湖底的地形上一點點
// 冰上的積雪：湖心座標系（0 = 湖心），半徑佔湖半徑的比例；stretch 是橢圓的長短比
const SNOW_PATCHES = [
  { x: -0.35, z: 0.3, radius: 0.22, stretch: 1.6, turn: 0.6 },
  { x: 0.4, z: -0.25, radius: 0.16, stretch: 1.3, turn: 2.1 },
  { x: 0.15, z: 0.55, radius: 0.12, stretch: 1.8, turn: 1.2 },
]
const SNOW_LIFT = 0.01 // 積雪浮在冰上一點點
const DOCK = { board: 0.1, post: 0.12, sides: 8 } // 碼頭：木板厚度、木樁粗細與邊數
const FIRE_PIT = {
  stones: 9,
  ring: 0.85, // 石頭圍成的圈半徑
  stone: 0.24,
  log: { radius: 0.09, length: 1.1, tilt: 0.35 },
  flames: [
    { radius: 0.38, height: 0.9, color: 0 }, // color：style.js 的 interiors.flames 第幾個（外、中、內）
    { radius: 0.26, height: 0.75, color: 1 },
    { radius: 0.14, height: 0.55, color: 2 },
  ],
  sides: 8,
  glow: 4, // 夜晚照亮地面的半徑
  colliderRadius: 1.1,
  benchDistance: 2.4, // 長椅離火堆多遠
  flicker: { speed: 9, amount: 0.12, beat: 2 / 3 }, // 火焰晃動的快慢與幅度（佔高度的比例）；beat：第二個波的快慢（兩個波疊起來才不規律）
}

export function createZone() {
  const place = getPlace('lake-cabin')
  const k = outerConfig.lakeCabin
  const colors = styleConfig.outer
  const frame = placeFrame(place)
  const ground = (x, z) => {
    const w = frameToWorld(frame, x, z)
    return groundHeight(w.x, w.z)
  }

  const builder = createBuilder()
  const colliders = []
  const floors = []

  // 原木小屋（正面朝湖）
  const cabinAt = { x: k.cabin.x, z: k.cabin.z, ry: facingToRy(k.cabin.facing) }
  builder.begin({ ...cabinAt, y: ground(k.cabin.x, k.cabin.z) })
  const cabin = addLogCabin(builder, k.cabin)
  builder.end()
  colliders.push(...placeColliders(cabin.colliders, cabinAt))
  floors.push(...placeColliders(cabin.floors, cabinAt))

  // 結冰的湖面和上面的積雪
  const lake = k.lake
  builder.solid(new THREE.CircleGeometry(lake.radius, ICE.segments).rotateX(-Math.PI / 2), colors.ice, { x: lake.x, y: lake.level + ICE.lift, z: lake.z })
  for (const patch of SNOW_PATCHES) {
    builder.solid(new THREE.CircleGeometry(lake.radius * patch.radius, ICE.segments / 2).rotateX(-Math.PI / 2), colors.iceSnow, {
      x: lake.x + patch.x * lake.radius,
      y: lake.level + ICE.lift + SNOW_LIFT,
      z: lake.z + patch.z * lake.radius,
      ry: patch.turn,
      sx: patch.stretch,
    })
  }

  // 碼頭：從岸上往湖心伸出去
  const dock = addDock(builder, k, ground)
  floors.push(dock.floor)
  colliders.push(...dock.colliders)

  // 結凍在冰裡的划艇（一半埋在冰裡、斜斜的）
  const boat = k.rowboat
  const boatAngle = facingToRy(boat.angle)
  builder.solid(createBoatGeometry('dinghy', boat.length, colors.boat), null, {
    x: lake.x + Math.sin(boatAngle) * boat.distance,
    y: lake.level + ICE.lift,
    z: lake.z + Math.cos(boatAngle) * boat.distance,
    ry: facingToRy(boat.facing),
    rz: boat.tilt,
  })

  colliders.push(addSignpost(builder, place.name, { ...k.signpost, y: ground(k.signpost.x, k.signpost.z) }))
  const fire = addFirePit(builder, k.firePit, ground)
  colliders.push(...fire.colliders)

  const built = builder.build()
  const local = new THREE.Group()
  local.position.set(frame.x, 0, frame.z)
  local.rotation.y = frame.ry
  local.add(built.object, fire.object)

  return {
    object: local,
    colliders: placeColliders(colliders, frame),
    floors: placeColliders(floors, frame),
    update(dt, elapsed) {
      fire.update(elapsed)
    },
    dispose() {
      built.dispose()
      fire.dispose()
    },
  }
}

// 碼頭：木板平台＋兩排木樁；地板讓人走得上去（高度固定，從岸上一路平平的伸到冰上）
function addDock(builder, k, ground) {
  const d = k.dock
  const a = facingToRy(d.angle)
  const ux = Math.sin(a)
  const uz = Math.cos(a)
  const middle = d.from - d.length / 2
  const x = k.lake.x + ux * middle
  const z = k.lake.z + uz * middle
  const start = { x: k.lake.x + ux * d.from, z: k.lake.z + uz * d.from }
  const deckY = ground(start.x, start.z) + d.height
  const colors = styleConfig.outer
  builder.begin({ x, z, ry: a })
  builder.solid(new THREE.BoxGeometry(d.width, DOCK.board, d.length), colors.deck, { y: deckY - DOCK.board / 2 })
  const posts = Math.floor(d.length / d.postSpacing) + 1
  for (let i = 0; i < posts; i++) {
    const along = -d.length / 2 + (d.length * i) / (posts - 1)
    for (const side of [-1, 1]) {
      const px = x + Math.cos(a) * side * (d.width / 2) + ux * along
      const pz = z - Math.sin(a) * side * (d.width / 2) + uz * along
      const bottom = ground(px, pz)
      const height = deckY - bottom
      builder.solid(new THREE.CylinderGeometry(DOCK.post, DOCK.post, height, DOCK.sides), colors.pilings, {
        x: (side * d.width) / 2,
        y: bottom + height / 2,
        z: along,
      })
    }
  }
  builder.end()
  return {
    floor: { type: 'box', x, z, halfWidth: d.width / 2, halfDepth: d.length / 2, rotation: a, heightBack: deckY, heightFront: deckY },
    colliders: [],
  }
}

// 火堆：一圈石頭、交叉的木柴（靜態，加進 builder）；火焰是另外的網格（夜晚會亮、會晃）、地上一圈暖光
function addFirePit(builder, at, ground) {
  const f = FIRE_PIT
  const colors = styleConfig.outer
  const y = ground(at.x, at.z)
  builder.begin({ x: at.x, y, z: at.z })
  for (let i = 0; i < f.stones; i++) {
    const a = (i / f.stones) * TAU
    builder.solid(new THREE.DodecahedronGeometry(f.stone), colors.rocks, { x: Math.sin(a) * f.ring, y: f.stone / 2, z: Math.cos(a) * f.ring, ry: a })
  }
  for (const turn of [0, Math.PI / 2]) {
    builder.solid(new THREE.CylinderGeometry(f.log.radius, f.log.radius, f.log.length, f.sides), colors.firewood, { y: f.log.radius, ry: turn, rz: Math.PI / 2 - f.log.tilt })
  }
  builder.end()
  const benches = [Math.PI / 2, -Math.PI / 2].map((turn) =>
    addBench(builder, { x: at.x + Math.sin(turn) * f.benchDistance, z: at.z + Math.cos(turn) * f.benchDistance, ry: turn + Math.PI }),
  )

  // 火焰：幾層圓錐（外、中、內），用燈串那種夜晚會亮的材質（頂點色）
  const flameColors = styleConfig.interiors.flames
  const merged = mergePainted(
    f.flames.map((flame) => ({ geometry: new THREE.ConeGeometry(flame.radius, flame.height, f.sides), color: flameColors[flame.color], at: { y: flame.height / 2 } })),
  )
  const flameMaterial = createNightMaterial('bulb', { vertexColors: true })
  const flames = new THREE.Mesh(merged, flameMaterial)
  flames.position.set(at.x, y + f.log.radius, at.z)
  const glow = createGroundGlow(f.glow, 'fireGlow')
  glow.position.set(at.x, y, at.z)
  const group = new THREE.Group()
  group.add(flames, glow)

  return {
    object: group,
    colliders: [{ type: 'circle', x: at.x, z: at.z, r: f.colliderRadius }, ...benches],
    update(elapsed) {
      flames.scale.y = 1 + Math.sin(elapsed * f.flicker.speed) * Math.sin(elapsed * f.flicker.speed * f.flicker.beat) * f.flicker.amount
    },
    dispose() {
      merged.dispose()
      releaseNight(flameMaterial)
      glow.geometry.dispose()
      releaseNight(glow.material)
    },
  }
}
