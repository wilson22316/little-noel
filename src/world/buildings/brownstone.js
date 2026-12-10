// 住宅區的 brownstone 排屋外觀（spec 2.3）：門口石階（stoop）、鐵欄杆，
// 大門掛花圈、欄杆纏松枝和燈串；一棟一棟加進同一個 builder，整區合併成幾個網格
// 自己的家（spec 7）：外殼另外合併（進屋時隱藏），大門換成會開的門板，石階可以走上去
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { styleConfig } from '../../config/style.js'
import { townConfig } from '../../config/town.js'
import { brownstoneChimney } from '../layout.js'
import { addBulbString, shade } from './kit.js'

const ROUND_SEGMENTS = 2
const ROUNDING = 0.15
const GARDEN_PROUD = 0.04 // 半地下那層的牆比上面凸出一點
const CORNICE = { height: 0.45, depth: 0.6, overhang: 0.15, top: 0.6 } // 屋頂的簷口（top：簷口離屋頂多遠）
const ROOF_SNOW = 0.3 // 屋頂積雪厚度
const LINTEL = { extra: 0.3, height: 0.22, depth: 0.18, gap: 0.15 } // 窗戶上方的石楣
const SILL = { extra: 0.2, height: 0.12, depth: 0.25 } // 窗台
const GLASS_LIFT = 0.02 // 玻璃浮在牆前面一點點
const GARDEN_WINDOW = { x: 0.5, width: 1.6, height: 0.7 } // 半地下的窗戶（x 佔窗戶間距的比例）
const PEDIMENT = { width: 1.9, height: 0.3, depth: 0.35, gap: 0.05 } // 大門上方的門楣
const WREATH = { radius: 0.36, tube: 0.12, y: 1.7, out: 0.2, radialSegments: 6, tubularSegments: 18 }
const WREATH_BOW = { width: 0.28, height: 0.2, depth: 0.1 }
const RAIL = { height: 0.9, thickness: 0.07, balusters: 5, baluster: 0.05, newel: 0.16, newelExtra: 0.25, out: 0.05 } // 欄杆
const GARLAND = { radius: 0.11, sides: 6, lift: 0.06 } // 纏在欄杆上的松枝
const BULB_LIFT = 0.16 // 燈泡在欄杆上方多高
const PLAQUE = { width: 2.4, height: 0.55, lift: 0.75 } // 自己的家的門牌（lift：在門上方多高）
const DOORWAY_LIFT = 0.01 // 門打開時看到的門洞（浮在牆前面一點點）
const RAIL_COLLIDER = 0.08 // 可以走上去的石階：兩側欄杆的碰撞寬度的一半
const CHIMNEY_OPENING = 0.6 // 煙囪口（黑色）佔煙囪寬、深的比例
const CHIMNEY_SOOT_LIFT = 0.01 // 煙囪口浮在積雪上面一點點

/** 大門的位置（自己座標系）：x、門檻高度 y、外牆那一面 z；外觀的頂端高度 top；煙囪口的高度 chimneyTop */
export function brownstoneLayout() {
  const h = townConfig.residential.house
  const top = h.parlorHeight + h.floors * h.floorHeight + CORNICE.top
  return {
    doorX: -h.columnSpacing,
    doorY: h.parlorHeight,
    front: h.depth / 2,
    top,
    chimneyTop: top + h.chimney.height + h.chimney.snow,
  }
}

/**
 * 正面的窗戶（自己座標系）：每層三扇（一樓左邊那扇是大門），加上半地下的一扇
 * 階段 7 點房子時窗戶燈閃一下（effects/houseReaction.js）也照這份位置
 * @returns {{ x: number, y: number, width: number, height: number, z: number }[]} 玻璃的中心、大小、玻璃那一面的 z
 */
export function brownstoneWindows() {
  const h = townConfig.residential.house
  const { front } = brownstoneLayout()
  const list = []
  for (let floor = 0; floor < h.floors; floor++) {
    const y = h.parlorHeight + floor * h.floorHeight + h.floorHeight / 2
    for (const column of [-1, 0, 1]) {
      if (floor === 0 && column === -1) continue
      list.push({ x: column * h.columnSpacing, y, width: h.windowWidth, height: h.windowHeight, z: front })
    }
  }
  list.push({ x: h.columnSpacing * GARDEN_WINDOW.x, y: h.parlorHeight / 2, width: GARDEN_WINDOW.width, height: GARDEN_WINDOW.height, z: front + GARDEN_PROUD })
  return list
}

/**
 * 把一棟 brownstone 的外殼（石階以外）加進 builder（正面朝 +Z、原點在地面中心）
 * @param {object} options
 * @param {string} options.color 外牆顏色
 * @param {string} options.doorColor 大門顏色
 * @param {() => boolean} options.isLit 每扇窗戶夜晚會不會亮（每扇呼叫一次）
 * @param {string} [options.plaque] 門牌文字（自己的家才有）
 * @param {boolean} [options.door] false：不做大門和花圈（改用 door.js 會開的門板），門的位置放一片門洞
 * @returns 自己座標系的碰撞物
 */
export function addBrownstone(builder, { color, doorColor, isLit, plaque, door = true }) {
  const h = townConfig.residential.house
  const colors = styleConfig.town
  const W = h.width
  const D = h.depth
  const { doorX, top, front } = brownstoneLayout()
  const DOOR = h.door

  // 牆、半地下那層、簷口、屋頂積雪
  builder.solid(new RoundedBoxGeometry(W, top, D, ROUND_SEGMENTS, ROUNDING), color, { y: top / 2 })
  builder.solid(new THREE.BoxGeometry(W + GARDEN_PROUD * 2, h.parlorHeight, D + GARDEN_PROUD * 2), shade(color, colors.gardenShade), {
    y: h.parlorHeight / 2,
  })
  builder.solid(new THREE.BoxGeometry(W + CORNICE.overhang * 2, CORNICE.height, CORNICE.depth), colors.cream, {
    y: top - CORNICE.height / 2,
    z: front + CORNICE.depth / 2 - CORNICE.overhang,
  })
  builder.solid(new THREE.BoxGeometry(W, ROOF_SNOW, D), styleConfig.snowColor, { y: top + ROOF_SNOW / 2 })

  // 屋頂的煙囪（階段 5 送禮物：聖誕老人從這裡進屋）：磚砌的煙囪、頂端凸出的邊、積雪、黑色的煙囪口
  const ch = h.chimney
  const spot = brownstoneChimney()
  const capWidth = ch.width + ch.cap * 2
  const capDepth = ch.depth + ch.cap * 2
  builder.solid(new THREE.BoxGeometry(ch.width, ch.height, ch.depth), colors.chimney, { x: spot.x, y: top + ch.height / 2, z: spot.z })
  builder.solid(new THREE.BoxGeometry(capWidth, ch.capHeight, capDepth), colors.cream, { x: spot.x, y: top + ch.height - ch.capHeight / 2, z: spot.z })
  builder.solid(new THREE.BoxGeometry(capWidth, ch.snow, capDepth), styleConfig.snowColor, { x: spot.x, y: top + ch.height + ch.snow / 2, z: spot.z })
  builder.solid(new THREE.PlaneGeometry(ch.width * CHIMNEY_OPENING, ch.depth * CHIMNEY_OPENING), styleConfig.interiors.soot, {
    x: spot.x,
    y: top + ch.height + ch.snow + CHIMNEY_SOOT_LIFT,
    z: spot.z,
    rx: -Math.PI / 2,
  })

  // 窗戶：每層三扇，一樓左邊那扇是大門；半地下一扇
  for (const w of brownstoneWindows()) addWindow(builder, w.x, w.y, w.width, w.height, w.z, isLit())

  // 大門（或門洞）、門楣、花圈
  const doorBottom = h.parlorHeight
  if (door) {
    builder.solid(new THREE.BoxGeometry(DOOR.width, DOOR.height, DOOR.depth), doorColor, {
      x: doorX,
      y: doorBottom + DOOR.height / 2,
      z: front + DOOR.depth / 2,
    })
    builder.begin({ x: doorX, y: doorBottom, z: front })
    addWreath(builder)
    builder.end()
  } else {
    // 門打開時看到的門洞：白天是暗的、夜晚是暖黃色（像屋裡亮著燈）
    builder.window(new THREE.PlaneGeometry(DOOR.width, DOOR.height), { x: doorX, y: doorBottom + DOOR.height / 2, z: front + DOORWAY_LIFT })
  }
  builder.solid(new THREE.BoxGeometry(PEDIMENT.width, PEDIMENT.height, PEDIMENT.depth), colors.cream, {
    x: doorX,
    y: doorBottom + DOOR.height + PEDIMENT.gap + PEDIMENT.height / 2,
    z: front + PEDIMENT.depth / 2,
  })
  if (plaque) {
    builder.sign(plaque, { width: PLAQUE.width, height: PLAQUE.height }, {
      x: doorX,
      y: doorBottom + DOOR.height + PLAQUE.lift,
      z: front,
    })
  }

  return [{ type: 'box', x: 0, z: 0, halfWidth: W / 2, halfDepth: D / 2 }]
}

/**
 * 大門上的花圈和蝴蝶結；座標原點在門板底部中間、外牆那一面
 * （自己的家的花圈掛在會開的門板上，跟著門一起轉）
 */
export function addWreath(builder) {
  const colors = styleConfig.town
  builder.solid(new THREE.TorusGeometry(WREATH.radius, WREATH.tube, WREATH.radialSegments, WREATH.tubularSegments), colors.garland, {
    y: WREATH.y,
    z: WREATH.out,
  })
  builder.solid(new THREE.BoxGeometry(WREATH_BOW.width, WREATH_BOW.height, WREATH_BOW.depth), colors.red, {
    y: WREATH.y - WREATH.radius,
    z: WREATH.out + WREATH.tube,
  })
}

/**
 * 門口的石階、兩側鐵欄杆、松枝和燈串
 * @param {object} [options]
 * @param {boolean} [options.walkable] true：可以走上去（自己的家），碰撞只有兩側欄杆，另外回傳石階的斜坡地板
 * @returns {{ colliders: object[], floors: object[] }} 自己座標系
 */
export function addStoop(builder, { walkable = false } = {}) {
  const h = townConfig.residential.house
  const colors = styleConfig.town
  const { doorX, front } = brownstoneLayout()

  // 石階：最高一階貼著大門，越往外越低
  const rise = h.parlorHeight / h.stoopSteps
  const run = h.stoopRun / h.stoopSteps
  for (let step = 1; step <= h.stoopSteps; step++) {
    const height = step * rise
    builder.solid(new THREE.BoxGeometry(h.stoopWidth, height, run), colors.stone, {
      x: doorX,
      y: height / 2,
      z: front + (h.stoopSteps - step + 0.5) * run,
    })
  }

  // 石階兩側的鐵欄杆：斜扶手、直欄杆、底部的柱子，扶手纏松枝和燈串
  const low = { z: front + h.stoopRun - run / 2, y: rise + RAIL.height } // 最低一階上方
  const high = { z: front + run / 2, y: h.parlorHeight + RAIL.height } // 最高一階上方
  const length = Math.hypot(low.z - high.z, high.y - low.y)
  const slope = Math.atan2(high.y - low.y, low.z - high.z)
  const middle = { y: (low.y + high.y) / 2, z: (low.z + high.z) / 2 }
  for (const side of [-1, 1]) {
    const x = doorX + side * (h.stoopWidth / 2 + RAIL.out)
    builder.solid(new THREE.BoxGeometry(RAIL.thickness, RAIL.thickness, length), colors.iron, { x, ...middle, rx: slope })
    for (let i = 0; i < RAIL.balusters; i++) {
      const t = (i + 0.5) / RAIL.balusters
      const z = low.z + (high.z - low.z) * t
      const railY = low.y + (high.y - low.y) * t
      const stepTop = Math.ceil(h.stoopSteps - (z - front) / run) * rise
      builder.solid(new THREE.BoxGeometry(RAIL.baluster, railY - stepTop, RAIL.baluster), colors.iron, {
        x,
        y: (railY + stepTop) / 2,
        z,
      })
    }
    builder.solid(new THREE.BoxGeometry(RAIL.newel, RAIL.height + RAIL.newelExtra, RAIL.newel), colors.iron, {
      x,
      y: (RAIL.height + RAIL.newelExtra) / 2,
      z: front + h.stoopRun,
    })
    builder.solid(new THREE.CylinderGeometry(GARLAND.radius, GARLAND.radius, length, GARLAND.sides), colors.garland, {
      x,
      y: middle.y + GARLAND.lift,
      z: middle.z,
      rx: slope + Math.PI / 2,
    })
    addBulbString(builder, { x, y: low.y + BULB_LIFT, z: low.z }, { x, y: high.y + BULB_LIFT, z: high.z })
  }

  const stoop = { x: doorX, z: front + h.stoopRun / 2, halfWidth: h.stoopWidth / 2 + RAIL.out, halfDepth: h.stoopRun / 2 }
  if (!walkable) return { colliders: [{ type: 'box', ...stoop }], floors: [] }
  // 斜坡：每一階的中間剛好是那一階的高度（外緣半階高、貼著大門的地方是門檻高度）
  return {
    colliders: [-1, 1].map((side) => ({
      type: 'box',
      x: doorX + side * (h.stoopWidth / 2 + RAIL.out),
      z: stoop.z,
      halfWidth: RAIL_COLLIDER,
      halfDepth: stoop.halfDepth,
    })),
    floors: [{ type: 'box', ...stoop, heightBack: h.parlorHeight + rise / 2, heightFront: rise / 2, maxHeight: h.parlorHeight }],
  }
}

function addWindow(builder, x, y, width, height, front, lit) {
  const colors = styleConfig.town
  builder.solid(new THREE.BoxGeometry(width + LINTEL.extra, LINTEL.height, LINTEL.depth), colors.cream, {
    x,
    y: y + height / 2 + LINTEL.gap,
    z: front + LINTEL.depth / 2,
  })
  builder.solid(new THREE.BoxGeometry(width + SILL.extra, SILL.height, SILL.depth), colors.cream, {
    x,
    y: y - height / 2 - SILL.height / 2,
    z: front + SILL.depth / 2,
  })
  const glass = new THREE.PlaneGeometry(width, height)
  const at = { x, y, z: front + GLASS_LIFT }
  if (lit) builder.window(glass, at)
  else builder.solid(glass, colors.darkGlass, at)
}
