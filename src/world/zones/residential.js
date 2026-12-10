// 區域：住宅區 Brownstone Row（spec 2.2、2.3）
// 沿第 2 圈外側排成弧形、面向中心，放射路兩側空出來；最靠近「自己的家」方位的那一棟就是自己的家（排法在 layout.js 的 brownstoneRow）
// 自己的家可以進去（spec 7）：外殼另外合併（進屋時隱藏）、大門會開、石階可以走上去
// 點房子（階段 7、spec 18.5）：自己的家打開地點卡片，其他鄰居的窗戶閃燈、煙囪冒煙
import * as THREE from 'three'
import { styleConfig } from '../../config/style.js'
import { townConfig } from '../../config/town.js'
import { worldConfig } from '../../config/world.js'
import { rideConfig } from '../../config/rides.js'
import { getPlace } from '../../data/places.js'
import { addBrownstone, addStoop, addWreath, brownstoneLayout } from '../buildings/brownstone.js'
import { createDoor } from '../buildings/door.js'
import { createBuilder, createFrame, placeColliders } from '../buildings/kit.js'
import { createHouseReaction } from '../effects/houseReaction.js'
import { brownstoneRow, facingCenter, residentialRoads } from '../layout.js'
import { createRandom } from '../noise.js'

const LIGHTS_SEED_OFFSET = 1 // 窗戶亮燈的亂數和其他東西錯開
const SIGN_POLE = { radius: 0.07, sides: 8, offset: 1.5, bearingShare: 0.7 } // 路牌：離路邊多遠、在空出來的角度的哪裡

export function createZone() {
  const r = townConfig.residential
  const house = r.house
  const colors = styleConfig.town
  const roads = residentialRoads()
  const home = getPlace('home')

  const random = createRandom(worldConfig.seed + LIGHTS_SEED_OFFSET)
  const builder = createBuilder()
  const homeBuilder = createBuilder() // 自己的家的外殼：進屋時整個隱藏
  const colliders = []
  const floors = []
  let homeAt = null
  let homeShell = []
  const row = brownstoneRow()
  row.forEach(({ at, home: isHome }, i) => {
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

  // 點到的地方離哪一棟最近（太遠的不算，例如路牌）
  const reaction = createHouseReaction()
  group.add(reaction.object)
  const click = {
    object: group, // 煙和閃燈在效果圖層，射線打不到
    react(hit) {
      let nearest = null
      let best = rideConfig.clicks.houseReach
      for (const house of row) {
        const distance = Math.hypot(hit.point.x - house.at.x, hit.point.z - house.at.z)
        if (distance < best) [nearest, best] = [house, distance]
      }
      if (!nearest) return null
      if (nearest.home) return { place: 'home', sound: 'tap' }
      reaction.play(nearest.at)
      return { sound: 'puff' }
    },
  }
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
    clicks: [click],
    update(dt) {
      reaction.update(dt)
    },
    dispose() {
      built.dispose()
      homeBuilt.dispose()
      door.dispose()
      reaction.dispose()
    },
  }
}
