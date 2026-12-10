// 自己的家的室內（spec 7）：brownstone 一樓（石階上去那層）的客廳，有聖誕樹和火爐
// 階段 5 的互動（spec 16，activities/home.js）：火爐旁的小狗小貓、聖誕樹的吊飾、蠟燭、聖誕大餐、送禮物的最後一份；
// 從煙囪進屋（送禮物）站在火爐前面（anchors.hearth）
import * as THREE from 'three'
import { activityConfig } from '../../config/activities.js'
import { interiorConfig } from '../../config/interiors.js'
import { styleConfig } from '../../config/style.js'
import { townConfig } from '../../config/town.js'
import { worldConfig } from '../../config/world.js'
import { brownstoneLayout } from '../buildings/brownstone.js'
import { addBulbString, createBuilder, placeColliders } from '../buildings/kit.js'
import { createHomeActivities } from '../activities/home.js'
import { createRandom } from '../noise.js'
import { addCandle, addGrid, addPendant, addRoom, addTable, addTree, createFire, createTwinkle, pick } from './parts.js'

const SEED_OFFSET = 2 // 亂數和其他東西錯開
const FRONT_WINDOW_COLUMNS = [0, 1] // 一樓正面的兩扇窗（左邊那格是大門，同 brownstone.js）
const PLANK_STAGGER = 2 // 相鄰的木條顏色錯開
const FIREPLACE_RY = -Math.PI / 2 // 火爐在右牆，面向 -X（室內）
const SOFA_RY = Math.PI / 2 // 沙發面向 +X（火爐）
const SOOT_LIFT = 0.005 // 爐口的黑色浮在磚牆前面一點點
const HEARTH_EXTRA = 0.15 // 爐前石板比壁爐兩邊多出多少
const LOGS = { radius: 0.07, length: 0.75, sides: 6 } // 爐口的兩根木柴
const STOCKING = { width: 0.17, length: 0.32, depth: 0.07, cuff: 0.1, foot: 0.17, footHeight: 0.11 } // 壁爐上的襪子
const GARLAND = { radius: 0.06, sides: 6 } // 壁爐檯子前緣的松枝
const CANDLE_SPREAD = 0.6 // 壁爐檯子上的蠟燭排開多寬（佔壁爐寬度的比例）
const CANDLE_DEPTH = 0.4 // 蠟燭放在檯子前後的哪裡（佔檯子深度的比例）
const TABLE_CANDLE_GAP = 0.36 // 餐桌上兩根蠟燭的間距
const GLOW_LIFT = 0.01 // 爐火照亮地面的暖光（中心在石板前緣）浮在石板上面一點點
const RUG_LIFT = 0.006 // 地毯浮在地板上面一點點
const SOFA_ARM_HEIGHT = 0.65
const CUSHION = { radius: 0.4, height: 0.1, sides: 16 } // 寵物墊（階段 5 的小狗小貓）
const UP = new THREE.Vector3(0, 1, 0)

/** @param {object} context 階段 5 的互動要用的東西（activities/activities.js 的 createActivityContext） */
export function createInterior(context) {
  const house = townConfig.residential.house
  const c = interiorConfig.home
  const colors = styleConfig.interiors
  const { doorX, doorY } = brownstoneLayout()
  const random = createRandom(worldConfig.seed + SEED_OFFSET)
  const builder = createBuilder({ bulbRadius: interiorConfig.bulbRadius })

  const { colliders, floors, room } = addRoom(builder, {
    halfWidth: house.width / 2,
    halfDepth: house.depth / 2,
    floor: doorY,
    height: c.height,
    wainscot: c.wainscot,
    door: { x: doorX, width: house.door.width, height: house.door.height },
    windows: FRONT_WINDOW_COLUMNS.map((column) => ({
      x: column * house.columnSpacing,
      y: house.floorHeight / 2,
      width: house.windowWidth,
      height: house.windowHeight,
    })),
    colors: { wallpaper: colors.home.wallpaper, wainscot: colors.home.wainscot },
    tile: { x: interiorConfig.plankWidth, z: interiorConfig.plankLength },
    floorColor: (i, j) => pick(colors.home.floor, i * PLANK_STAGGER + j),
  })

  // 以下的高度都從地板算
  builder.begin({ y: room.floor })
  colliders.push(...addTree(builder, c.tree, random))

  // 右牆的火爐：煙囪牆、爐口、壁爐框、檯子、石板、木柴、襪子、松枝、蠟燭
  // 火爐自己的座標：x 沿著牆、+Z 朝室內
  const f = c.fireplace
  const fireplaceAt = { x: room.maxX, z: f.z, ry: FIREPLACE_RY }
  const legWidth = (f.width - f.opening.width) / 2
  const surroundZ = f.breastDepth + f.surroundDepth / 2
  const hearthDepth = f.surroundDepth + f.hearth.depth
  const shelfTop = f.surroundHeight + f.shelf.height
  const shelfFront = f.breastDepth + f.shelf.depth
  builder.begin(fireplaceAt)
  builder.solid(new THREE.BoxGeometry(f.width, c.height, f.breastDepth), colors.home.brick, { y: c.height / 2, z: f.breastDepth / 2 })
  builder.solid(new THREE.PlaneGeometry(f.opening.width, f.opening.height), colors.soot, {
    y: f.opening.height / 2,
    z: f.breastDepth + SOOT_LIFT,
  })
  for (const side of [-1, 1]) {
    builder.solid(new THREE.BoxGeometry(legWidth, f.surroundHeight, f.surroundDepth), colors.home.mantel, {
      x: side * (f.opening.width / 2 + legWidth / 2),
      y: f.surroundHeight / 2,
      z: surroundZ,
    })
  }
  builder.solid(new THREE.BoxGeometry(f.opening.width, f.surroundHeight - f.opening.height, f.surroundDepth), colors.home.mantel, {
    y: (f.surroundHeight + f.opening.height) / 2,
    z: surroundZ,
  })
  builder.solid(new THREE.BoxGeometry(f.width + f.shelf.overhang * 2, f.shelf.height, f.shelf.depth), colors.home.mantel, {
    y: f.surroundHeight + f.shelf.height / 2,
    z: f.breastDepth + f.shelf.depth / 2,
  })
  builder.solid(new THREE.BoxGeometry(f.width + HEARTH_EXTRA * 2, f.hearth.height, hearthDepth), colors.home.hearth, {
    y: f.hearth.height / 2,
    z: f.breastDepth + hearthDepth / 2,
  })
  for (const side of [-1, 1]) {
    builder.solid(new THREE.CylinderGeometry(LOGS.radius, LOGS.radius, LOGS.length, LOGS.sides), colors.log, {
      y: f.hearth.height + LOGS.radius,
      z: surroundZ + side * LOGS.radius,
      rz: Math.PI / 2,
    })
  }
  for (let i = 0; i < c.stockings; i++) {
    const x = (i - (c.stockings - 1) / 2) * (f.width / c.stockings)
    const z = shelfFront - STOCKING.depth
    const legTop = f.surroundHeight - STOCKING.cuff
    const [sock, cuff] = colors.home.stockings
    builder.solid(new THREE.BoxGeometry(STOCKING.width, STOCKING.cuff, STOCKING.depth), cuff, { x, y: f.surroundHeight - STOCKING.cuff / 2, z })
    builder.solid(new THREE.BoxGeometry(STOCKING.width, STOCKING.length, STOCKING.depth), sock, { x, y: legTop - STOCKING.length / 2, z })
    builder.solid(new THREE.BoxGeometry(STOCKING.foot, STOCKING.footHeight, STOCKING.depth), sock, {
      x: x + (STOCKING.foot - STOCKING.width) / 2,
      y: legTop - STOCKING.length + STOCKING.footHeight / 2,
      z,
    })
  }
  const garlandLength = f.width + f.shelf.overhang * 2
  const garlandY = shelfTop + GARLAND.radius
  const garlandZ = shelfFront - GARLAND.radius
  builder.solid(new THREE.CylinderGeometry(GARLAND.radius, GARLAND.radius, garlandLength, GARLAND.sides), colors.home.garland, {
    y: garlandY,
    z: garlandZ,
    rz: Math.PI / 2,
  })
  addBulbString(builder, { x: -garlandLength / 2, y: garlandY + GARLAND.radius, z: garlandZ }, { x: garlandLength / 2, y: garlandY + GARLAND.radius, z: garlandZ })
  const mantelCandles = []
  for (let i = 0; i < c.reserved.mantelCandles; i++) {
    const x = (i / (c.reserved.mantelCandles - 1) - 1 / 2) * f.width * CANDLE_SPREAD
    mantelCandles.push(addCandle(builder, x, shelfTop, f.breastDepth + f.shelf.depth * CANDLE_DEPTH))
  }
  builder.end()
  colliders.push(
    ...placeColliders(
      [{ type: 'box', x: 0, z: (f.breastDepth + hearthDepth) / 2, halfWidth: f.width / 2 + HEARTH_EXTRA, halfDepth: (f.breastDepth + hearthDepth) / 2 }],
      fireplaceAt,
    ),
  )

  // 火爐前的地毯（條紋）
  builder.begin({ x: c.rug.x, y: RUG_LIFT, z: c.rug.z, rx: -Math.PI / 2 })
  addGrid(
    builder,
    { x0: -c.rug.width / 2, x1: c.rug.width / 2, y0: -c.rug.depth / 2, y1: c.rug.depth / 2 },
    { x: c.rug.width, y: c.rug.depth / c.rug.stripes },
    (_i, j) => pick(colors.home.rug, j),
  )
  builder.end()

  // 面向火爐的沙發：座位、靠背、兩邊扶手
  const s = c.sofa
  const sofaAt = { x: s.x, z: s.z, ry: SOFA_RY }
  builder.begin(sofaAt)
  builder.solid(new THREE.BoxGeometry(s.length, s.seatHeight, s.depth), colors.home.sofa, { y: s.seatHeight / 2 })
  builder.solid(new THREE.BoxGeometry(s.length, s.backHeight, s.arm), colors.home.sofa, { y: s.backHeight / 2, z: -s.depth / 2 + s.arm / 2 })
  for (const side of [-1, 1]) {
    builder.solid(new THREE.BoxGeometry(s.arm, SOFA_ARM_HEIGHT, s.depth), colors.home.sofa, {
      x: side * (s.length / 2 - s.arm / 2),
      y: SOFA_ARM_HEIGHT / 2,
    })
  }
  builder.end()
  colliders.push(...placeColliders([{ type: 'box', x: 0, z: 0, halfWidth: s.length / 2, halfDepth: s.depth / 2 }], sofaAt))

  // 窗邊的圓餐桌（聖誕大餐放這裡）、桌上的蠟燭、天花板的吊燈
  colliders.push(...addTable(builder, c.table, colors.home.tableCloth))
  const tableCandles = []
  for (let i = 0; i < c.reserved.tableCandles; i++) {
    const x = c.table.x + (i - (c.reserved.tableCandles - 1) / 2) * TABLE_CANDLE_GAP
    tableCandles.push(addCandle(builder, x, c.table.height, c.table.z))
  }
  addPendant(builder, { x: c.lamp.x, z: c.lamp.z, top: c.height, drop: c.lamp.drop, radius: c.lamp.radius })

  // 火爐兩側的寵物墊：小狗小貓待在上面（擋住玩家，才不會踩到）
  for (const spot of [c.reserved.dog, c.reserved.cat]) {
    builder.solid(new THREE.CylinderGeometry(CUSHION.radius, CUSHION.radius, CUSHION.height, CUSHION.sides), colors.home.cushion, {
      x: spot.x,
      y: CUSHION.height / 2,
      z: spot.z,
    })
    colliders.push({ type: 'circle', x: spot.x, z: spot.z, r: activityConfig.home.pets.colliderRadius })
  }
  builder.end()

  const built = builder.build()
  const twinkle = createTwinkle(built, random)

  // 爐火：放在火爐自己的座標裡
  const fire = createFire({ ...f.flame, glowRadius: f.glowRadius, haloSize: f.haloSize })
  const fireplace = new THREE.Group()
  fireplace.position.set(fireplaceAt.x, room.floor, fireplaceAt.z)
  fireplace.rotation.y = FIREPLACE_RY
  fire.object.position.set(0, f.hearth.height + LOGS.radius, surroundZ)
  fire.glow.position.set(0, f.hearth.height + GLOW_LIFT, f.breastDepth + hearthDepth)
  fireplace.add(fire.object, fire.glow)

  const floorAt = (spot, lift = 0) => ({ x: spot.x, y: room.floor + lift, z: spot.z })
  // 火爐自己的座標 → 室內的座標
  const fireplacePoint = (x, y, z) => new THREE.Vector3(x, y, z).applyAxisAngle(UP, FIREPLACE_RY).add(new THREE.Vector3(fireplaceAt.x, room.floor, fireplaceAt.z))
  // 階段 5 的位置（室內自己的座標）
  const anchors = {
    dog: floorAt(c.reserved.dog, CUSHION.height),
    cat: floorAt(c.reserved.cat, CUSHION.height),
    tree: { ...floorAt(c.tree), height: c.tree.height, radius: c.tree.radius }, // 吊飾掛在這棵樹上
    mantelCandles, // 燭芯的位置
    tableCandles,
    dinner: floorAt(c.table, c.table.height), // 聖誕大餐放在餐桌上
    hearth: { ...fireplacePoint(0, 0, f.breastDepth + hearthDepth + activityConfig.home.hearthOut), ry: FIREPLACE_RY }, // 從煙囪進屋：爐前石板外面、面向屋內
    fire: fireplacePoint(0, f.hearth.height + LOGS.radius, surroundZ), // 爐火（煤灰從這裡噴出來）
  }
  const activities = createHomeActivities({ anchors, floorY: room.floor, context })

  const group = new THREE.Group()
  group.add(built.object, fireplace, activities.object)

  return {
    object: group,
    colliders,
    floors,
    room,
    anchors,
    interactions: activities.interactions,
    clicks: activities.clicks,
    update(dt, elapsed, options) {
      twinkle(elapsed)
      fire.update(elapsed)
      activities.update(dt, elapsed, options)
    },
    dispose() {
      built.dispose()
      fire.dispose()
      activities.dispose()
    },
  }
}
