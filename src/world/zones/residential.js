// 區域：住宅區 Brownstone Row（spec 2.2、2.3）
// 沿第 2 圈外側排成弧形、面向中心，放射路兩側空出來；最靠近「自己的家」方位的那一棟就是自己的家
// 自己的家可以進去（spec 7）：外殼另外合併（進屋時隱藏）、大門會開、石階可以走上去
import * as THREE from 'three'
import { styleConfig } from '../../config/style.js'
import { townConfig } from '../../config/town.js'
import { worldConfig } from '../../config/world.js'
import { getPlace } from '../../data/places.js'
import { addBrownstone, addStoop, addWreath, brownstoneLayout } from '../buildings/brownstone.js'
import { createDoor } from '../buildings/door.js'
import { createBuilder, createFrame, placeColliders } from '../buildings/kit.js'
import { facingCenter } from '../layout.js'
import { createRandom } from '../noise.js'

const RADIANS_TO_DEGREES = 180 / Math.PI
const DEGREES_PER_TURN = 360
const HALF_TURN = 180
const LIGHTS_SEED_OFFSET = 1 // 窗戶亮燈的亂數和其他東西錯開
const SIGN_POLE = { radius: 0.07, sides: 8, offset: 1.5, bearingShare: 0.7 } // 路牌：離路邊多遠、在空出來的角度的哪裡

export function createZone() {
  const r = townConfig.residential
  const house = r.house
  const colors = styleConfig.town
  const front = worldConfig.ringRadius.middle
  const step = ((house.width + r.gap) / front) * RADIANS_TO_DEGREES // 一棟佔幾度
  const roads = worldConfig.radialRoads.bearings.filter((b) => b > r.from && b < r.to).sort((a, b) => a - b)
  const bearings = houseBearings(r.from, r.to, roads, r.roadGap, step)

  const home = getPlace('home')
  const offHome = (bearing) => Math.abs(((bearing - home.angle + DEGREES_PER_TURN + HALF_TURN) % DEGREES_PER_TURN) - HALF_TURN)
  let homeIndex = 0
  bearings.forEach((bearing, i) => {
    if (offHome(bearing) < offHome(bearings[homeIndex])) homeIndex = i
  })

  const random = createRandom(worldConfig.seed + LIGHTS_SEED_OFFSET)
  const builder = createBuilder()
  const homeBuilder = createBuilder() // 自己的家的外殼：進屋時整個隱藏
  const colliders = []
  const floors = []
  let homeAt = null
  let homeShell = []
  bearings.forEach((bearing, i) => {
    const at = facingCenter(front, bearing, house.depth)
    const isHome = i === homeIndex
    const shellBuilder = isHome ? homeBuilder : builder
    shellBuilder.begin(at)
    const shell = addBrownstone(shellBuilder, {
      color: colors.brownstones[i % colors.brownstones.length],
      doorColor: colors.door,
      isLit: () => random() < townConfig.windowLitChance,
      plaque: isHome ? home.name : undefined,
      door: !isHome,
    })
    shellBuilder.end()
    builder.begin(at)
    const stoop = addStoop(builder, { walkable: isHome })
    builder.end()
    colliders.push(...placeColliders(stoop.colliders, at))
    floors.push(...placeColliders(stoop.floors, at))
    if (isHome) {
      homeAt = at
      homeShell = placeColliders(shell, at)
    } else {
      colliders.push(...placeColliders(shell, at))
    }
  })

  // 自己的家的大門：會開的門板，花圈掛在門板上
  const { doorX, doorY, front: facade, top } = brownstoneLayout()
  const door = createDoor({ ...house.door, color: colors.homeDoor, decorate: (leafBuilder) => addWreath(leafBuilder) })
  door.object.position.set(doorX, doorY, facade)
  const doorFrame = createFrame(homeAt)
  doorFrame.add(door.object)

  // 路口的路牌（紐約街牌風格），面向中心
  const ring = worldConfig.ringRoads[1]
  const sign = r.streetSign
  for (const road of roads) {
    const at = facingCenter(ring.radius + ring.width / 2 + SIGN_POLE.offset, road + r.roadGap * SIGN_POLE.bearingShare, 0)
    builder.begin(at)
    builder.solid(new THREE.CylinderGeometry(SIGN_POLE.radius, SIGN_POLE.radius, sign.height, SIGN_POLE.sides), colors.iron, {
      y: sign.height / 2,
    })
    builder.sign(getPlace('residential').name, { width: sign.width, height: sign.signHeight, kind: 'street' }, {
      y: sign.height - sign.signHeight / 2,
      z: SIGN_POLE.radius,
    })
    builder.end()
    colliders.push(...placeColliders([{ type: 'circle', x: 0, z: 0, r: SIGN_POLE.radius }], at))
  }

  const built = builder.build()
  const homeBuilt = homeBuilder.build()
  const group = new THREE.Group()
  group.add(built.object, homeBuilt.object, doorFrame)
  return {
    object: group,
    colliders,
    floors,
    entrances: [
      {
        place: 'home',
        at: homeAt,
        doorway: { x: doorX, z: facade },
        door,
        exterior: homeBuilt.object,
        colliders: homeShell,
        bounds: { halfWidth: house.width / 2, halfDepth: house.depth / 2, height: top },
      },
    ],
    dispose() {
      built.dispose()
      homeBuilt.dispose()
      door.dispose()
    },
  }
}

// from～to 被放射路切成幾段（路的兩側各空出 gap 度），每段放得下幾棟就放幾棟、置中排列
function houseBearings(from, to, roads, gap, step) {
  const segments = []
  let start = from
  for (const road of roads) {
    segments.push([start, road - gap])
    start = road + gap
  }
  segments.push([start, to])
  const bearings = []
  for (const [a, b] of segments) {
    const count = Math.floor((b - a) / step)
    const margin = (b - a - count * step) / 2
    for (let i = 0; i < count; i++) bearings.push(a + margin + (i + 0.5) * step)
  }
  return bearings
}
