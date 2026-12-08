// 百種麵包店 Hundred Loaves Bakery 的室內（spec 7）：後牆的麵包架、櫃檯、櫥窗下的展示台，一共 100 個麵包；
// 右後角的磚窯有爐火，天花板掛燈串，左前角有一棵小聖誕樹，麵包架上方的黑板寫店名
import * as THREE from 'three'
import { interiorConfig } from '../../config/interiors.js'
import { styleConfig } from '../../config/style.js'
import { townConfig } from '../../config/town.js'
import { worldConfig } from '../../config/world.js'
import { getPlace } from '../../data/places.js'
import { bakeryWindows } from '../buildings/bakery.js'
import { addBulbString, createBuilder } from '../buildings/kit.js'
import { createRandom } from '../noise.js'
import { addPendant, addRoom, addTable, addTree, createFire, createTwinkle, pick } from './parts.js'

const SEED_OFFSET = 3 // 亂數和其他東西錯開
const SHELF_BACK = 0.04 // 麵包架的背板厚度
const SHELF_KINDS = ['boule', 'baguette', 'croissant', 'roll'] // 麵包架由下往上每層放的麵包
const DISPLAY_KINDS = ['boule', 'croissant'] // 展示台上輪流放的麵包
const DISPLAY_GAP = 0.06 // 展示台離前牆多遠
const DISPLAY_TOP = 0.05 // 展示台、櫃檯的檯面多出來的邊
const PASTRY = { radius: 0.09, height: 0.06, sides: 10, margin: 0.5, gap: 0.3 } // 櫃檯上的小點心：離櫃檯左端多遠開始、間距
const OVEN_SIDES = 18
const MOUTH_DEPTH = 0.4 // 窯口的黑色方塊有多深（一半埋在圓頂裡）
const MOUTH_PROUD = 0.04 // 窯口比圓頂凸出多少
const FIRE_OUT = 0.06 // 火焰在窯口前面多遠
const GLOW_LIFT = 0.01 // 地上的暖光浮在地板上面一點點
const CHIMNEY_SIDES = 10

// 麵包的形狀（公尺）
const LOAF = {
  boule: { radius: 0.13, flatten: 0.65, segments: 8 }, // 圓麵包
  baguette: { radius: 0.05, length: 0.38, capSegments: 2, sides: 6 }, // 長棍（沿著架子的深度放）
  croissant: { radius: 0.1, tube: 0.045, radialSegments: 5, tubularSegments: 8 }, // 可頌（半圈）
  roll: { radius: 0.085, flatten: 0.8, segments: 8 }, // 小餐包
}

export function createInterior() {
  const s = townConfig.bakery
  const c = interiorConfig.bakery
  const colors = styleConfig.interiors
  const random = createRandom(worldConfig.seed + SEED_OFFSET)
  const builder = createBuilder({ bulbRadius: interiorConfig.bulbRadius })
  const breadColor = () => pick(colors.bakery.bread, Math.floor(random() * colors.bakery.bread.length))

  const windows = bakeryWindows()
  const { colliders, floors, room } = addRoom(builder, {
    halfWidth: s.width / 2,
    halfDepth: s.depth / 2,
    floor: 0,
    height: c.height,
    wainscot: c.wainscot,
    door: { x: 0, width: s.door.width, height: s.door.height },
    windows,
    colors: { wallpaper: colors.bakery.wallpaper, wainscot: colors.bakery.wainscot },
    tile: { x: interiorConfig.tileSize, z: interiorConfig.tileSize },
    floorColor: (i, j) => pick(colors.bakery.floor, i + j),
  })

  // 以下的高度都從地板算
  builder.begin({ y: room.floor })

  // 後牆的麵包架：背板、直柱、層板，每層 perShelf 個麵包
  // 直柱放在麵包和麵包之間，才不會穿過麵包
  const sh = c.shelves
  const shelfLength = sh.to - sh.from
  const shelfX = (sh.from + sh.to) / 2
  const shelfZ = room.back + sh.depth / 2
  const slot = shelfLength / c.loaves.perShelf
  builder.solid(new THREE.BoxGeometry(shelfLength, sh.top, SHELF_BACK), colors.darkWood, { x: shelfX, y: sh.top / 2, z: room.back + SHELF_BACK / 2 })
  for (let i = 0; i < sh.posts; i++) {
    const x = sh.from + Math.round((i / (sh.posts - 1)) * c.loaves.perShelf) * slot
    builder.solid(new THREE.BoxGeometry(sh.post, sh.top, sh.depth), colors.darkWood, { x, y: sh.top / 2, z: shelfZ })
  }
  for (const level of [...sh.levels, sh.top]) {
    builder.solid(new THREE.BoxGeometry(shelfLength, sh.board, sh.depth), colors.wood, { x: shelfX, y: level - sh.board / 2, z: shelfZ })
  }
  sh.levels.forEach((level, row) => {
    for (let k = 0; k < c.loaves.perShelf; k++) {
      addLoaf(builder, pick(SHELF_KINDS, row), breadColor(), sh.from + (k + 1 / 2) * slot, level, shelfZ)
    }
  })
  colliders.push({ type: 'box', x: shelfX, z: shelfZ, halfWidth: shelfLength / 2, halfDepth: sh.depth / 2 })
  builder.sign(getPlace('bakery').name, { width: c.chalkboard.width, height: c.chalkboard.height, kind: 'chalk' }, {
    x: c.chalkboard.x,
    y: c.chalkboard.y,
    z: room.back,
  })

  // 櫥窗下的展示台，每台兩排麵包
  const d = c.displays
  const perRow = Math.ceil(c.loaves.perDisplay / c.loaves.rows)
  for (const w of windows) {
    const z = room.front - d.depth / 2 - DISPLAY_GAP
    builder.solid(new THREE.BoxGeometry(d.width, d.height, d.depth), colors.bakery.counter, { x: w.x, y: d.height / 2, z })
    builder.solid(new THREE.BoxGeometry(d.width + DISPLAY_TOP, DISPLAY_TOP, d.depth + DISPLAY_TOP), colors.bakery.counterTop, {
      x: w.x,
      y: d.height + DISPLAY_TOP / 2,
      z,
    })
    for (let k = 0; k < c.loaves.perDisplay; k++) {
      const row = k % c.loaves.rows
      const column = Math.floor(k / c.loaves.rows)
      const x = w.x + ((column + 1 / 2) / perRow - 1 / 2) * d.width
      const rowZ = z + ((row + 1 / 2) / c.loaves.rows - 1 / 2) * d.depth
      addLoaf(builder, pick(DISPLAY_KINDS, k), breadColor(), x, d.height + DISPLAY_TOP, rowZ)
    }
    colliders.push({ type: 'box', x: w.x, z, halfWidth: d.width / 2, halfDepth: d.depth / 2 })
  }

  // 櫃檯：檯面、收銀機、一排小點心
  const ct = c.counter
  const counterTop = ct.height + ct.top
  builder.solid(new THREE.BoxGeometry(ct.length, ct.height, ct.depth), colors.bakery.counter, { x: ct.x, y: ct.height / 2, z: ct.z })
  builder.solid(new THREE.BoxGeometry(ct.length + DISPLAY_TOP, ct.top, ct.depth + DISPLAY_TOP), colors.bakery.counterTop, {
    x: ct.x,
    y: ct.height + ct.top / 2,
    z: ct.z,
  })
  const rg = c.register
  builder.solid(new THREE.BoxGeometry(rg.width, rg.height, rg.depth), colors.bakery.register, { x: rg.x, y: counterTop + rg.height / 2, z: ct.z })
  for (let k = 0; k < c.loaves.onCounter; k++) {
    builder.solid(new THREE.CylinderGeometry(PASTRY.radius, PASTRY.radius, PASTRY.height, PASTRY.sides), pick(colors.bakery.pastry, k), {
      x: ct.x - ct.length / 2 + PASTRY.margin + k * PASTRY.gap,
      y: counterTop + PASTRY.height / 2,
      z: ct.z,
    })
  }
  colliders.push({ type: 'box', x: ct.x, z: ct.z, halfWidth: ct.length / 2, halfDepth: ct.depth / 2 })

  // 右後角的磚窯：底座、圓頂、窯口、通到天花板的煙囪
  const o = c.oven
  builder.begin({ x: o.x, z: o.z })
  builder.solid(new THREE.CylinderGeometry(o.radius, o.radius, o.base, OVEN_SIDES), colors.bakery.brick, { y: o.base / 2 })
  builder.solid(new THREE.SphereGeometry(o.radius, OVEN_SIDES, OVEN_SIDES / 2, 0, Math.PI * 2, 0, Math.PI / 2), colors.bakery.brick, {
    y: o.base,
  })
  builder.solid(new THREE.BoxGeometry(o.mouth.width, o.mouth.height, MOUTH_DEPTH), colors.soot, {
    y: o.base + o.mouth.height / 2,
    z: o.radius + MOUTH_PROUD - MOUTH_DEPTH / 2,
  })
  const chimneyBottom = o.base + o.radius
  builder.solid(new THREE.CylinderGeometry(o.chimney, o.chimney, c.height - chimneyBottom, CHIMNEY_SIDES), colors.bakery.brick, {
    y: (chimneyBottom + c.height) / 2,
  })
  builder.end()
  colliders.push({ type: 'circle', x: o.x, z: o.z, r: o.radius + MOUTH_PROUD })

  // 咖啡桌、小聖誕樹
  for (const table of c.tables) colliders.push(...addTable(builder, { ...c.table, ...table }))
  colliders.push(...addTree(builder, c.tree, random))

  // 天花板的燈串（中間往下垂）、櫃檯上方的吊燈
  const ls = c.lightStrings
  const stringY = c.height - ls.drop
  for (let i = 0; i < ls.count; i++) {
    const z = room.back + ((i + 1) / (ls.count + 1)) * (room.front - room.back)
    addBulbString(builder, { x: room.minX, y: stringY, z }, { x: room.maxX, y: stringY, z }, ls.sag)
  }
  for (const x of c.lamps.xs) addPendant(builder, { x, z: ct.z, top: c.height, drop: c.lamps.drop, radius: c.lamps.radius })
  builder.end()

  const built = builder.build()
  const twinkle = createTwinkle(built, random)

  // 窯裡的火（窯口朝 +Z）
  const fire = createFire({ ...o.flame, glowRadius: o.glowRadius, haloSize: o.haloSize })
  fire.object.position.set(o.x, room.floor + o.base, o.z + o.radius + MOUTH_PROUD + FIRE_OUT)
  fire.glow.position.set(o.x, room.floor + GLOW_LIFT, o.z + o.radius)

  const group = new THREE.Group()
  group.add(built.object, fire.object, fire.glow)
  return {
    object: group,
    colliders,
    floors,
    room,
    update(_dt, elapsed) {
      twinkle(elapsed)
      fire.update(elapsed)
    },
    dispose() {
      built.dispose()
      fire.dispose()
    },
  }
}

// 一個麵包，放在 (x, y, z)（y 是底部）
function addLoaf(builder, kind, color, x, y, z) {
  const l = LOAF[kind]
  if (kind === 'baguette') {
    builder.solid(new THREE.CapsuleGeometry(l.radius, l.length, l.capSegments, l.sides), color, { x, y: y + l.radius, z, rx: Math.PI / 2 })
  } else if (kind === 'croissant') {
    builder.solid(new THREE.TorusGeometry(l.radius, l.tube, l.radialSegments, l.tubularSegments, Math.PI), color, {
      x,
      y: y + l.tube,
      z,
      rx: -Math.PI / 2,
    })
  } else {
    builder.solid(new THREE.SphereGeometry(l.radius, l.segments, l.segments / 2), color, {
      x,
      y: y + l.radius * l.flatten,
      z,
      sy: l.flatten,
    })
  }
}
