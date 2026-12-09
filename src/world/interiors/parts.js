// 室內的共用零件：房間（牆、地板、天花板、線板、窗戶）、小聖誕樹、爐火、吊燈、桌椅、蠟燭、燈泡閃爍
// 座標都在 builder 目前的座標系（建築自己的座標：原點在建築底部中心、正面朝 +Z）；外觀夠用就好
import * as THREE from 'three'
import { interiorConfig } from '../../config/interiors.js'
import { styleConfig } from '../../config/style.js'
import { placeColliders } from '../buildings/kit.js'
import { createGroundGlow, createHalos, nightValue, releaseNight } from '../nightGlow.js'
import { SELF_LIT } from '../postprocess/paperPost.js'

const EPSILON = 1e-6
const FACE_LIFT = 0.005 // 壁紙、腰板浮在牆面前面一點點，避免閃爍
const PANE_LIFT = 0.01 // 窗玻璃再浮前面一點
const MUNTIN = { width: 0.05, depth: 0.03 } // 十字窗格

// 小聖誕樹：樹葉一層一層（底部離地、高度、半徑都是佔整棵樹的比例）
const TREE_TIERS = [
  { base: 0.1, height: 0.5, radius: 1 },
  { base: 0.36, height: 0.42, radius: 0.76 },
  { base: 0.6, height: 0.4, radius: 0.52 },
]
const TREE_SIDES = 10
const TRUNK = { radius: 0.09, sides: 8 } // 樹幹半徑（佔樹半徑的比例）
const SKIRT = { radius: 0.85, height: 0.04, sides: 16 } // 樹下的布（半徑佔樹半徑的比例）
const TREE_LIGHTS = { from: 0.14, to: 0.94, out: 0.04 } // 燈串從多高繞到多高（佔樹高的比例）、離樹葉多遠（公尺）
const TREE_STAR = { outer: 0.075, inner: 0.033, depth: 0.25, points: 5, lift: 0.6, halo: 0.4 } // 樹頂星星（佔樹高的比例；depth、lift 佔外半徑）
const TREE_GIFTS = { count: 4, size: 0.3, ring: 0.7, height: 0.75, ribbon: 0.18, proud: 0.01 } // 樹下的禮物（size、ring 佔樹半徑的比例）
const TREE_COLLIDER = 0.8 // 碰撞半徑佔樹半徑的比例

// 爐火
const FLAME_SIDES = 7
const FLAME_LAYERS = [1, 0.66, 0.38] // 外、中、內三層火焰的大小
const FLAME_FLATTEN = 0.55 // 火焰前後壓扁（從正面看比較像火）
const FLAME_LAYER_GAP = 0.15 // 裡面那層的正面比外面那層再往前多少（佔火焰厚度的比例）
const FLAME_SIDE_HEIGHT = 0.75 // 兩邊的火焰比中間矮
const FLICKER_RATIO = 1.7 // 兩個頻率疊起來，晃動才不會太規律
const FLICKER_PHASE = 2.1 // 每道火焰錯開
const GLOW_HIDDEN = 0.01 // 暖光淡到這個程度就不畫

// 吊燈、桌椅、蠟燭
const CORD = { radius: 0.012, sides: 6 }
const SHADE = { height: 0.8, sides: 14, bulb: 0.45, halo: 1.6 } // 燈罩高度、燈泡大小佔燈罩半徑的比例；夜晚的光暈直徑
const TABLE = { top: 0.05, pedestal: 0.07, foot: 0.32, footHeight: 0.04, sides: 20 }
const CLOTH = { overhang: 0.12, drop: 0.2, lift: 0.004 } // 桌巾：比桌面大多少、垂下多長
const CHAIR = { seat: 0.42, height: 0.45, thickness: 0.05, leg: 0.04, back: 0.5, collider: 0.28 }
const CANDLE = { radius: 0.035, height: 0.22, holder: 0.06, holderHeight: 0.04, sides: 8 }

/** 輪流用清單裡的東西（i 可以是負的） */
export function pick(list, i) {
  return list[((i % list.length) + list.length) % list.length]
}

/**
 * 小聖誕樹的樹葉在某個高度（從樹底算）的外輪廓半徑（燈串、階段 5 的吊飾貼著它）
 * @param {{ height: number, radius: number }} t 樹的設定（interiors.js 的 tree）
 * @returns {(y: number) => number}
 */
export function treeOutline(t) {
  return (y) =>
    Math.max(
      0,
      ...TREE_TIERS.map((tier) => {
        const base = tier.base * t.height
        const height = tier.height * t.height
        return y < base || y > base + height ? 0 : tier.radius * t.radius * (1 - (y - base) / height)
      }),
    )
}

/**
 * 房間：四面牆（前牆有門洞和窗戶）、地板、天花板、線板
 * @param {object} spec
 * @param {number} spec.halfWidth 建築外牆的一半寬（牆往內長 wallThickness）
 * @param {number} spec.halfDepth 建築外牆的一半深
 * @param {number} spec.floor 地板高度（從建築底部算）
 * @param {number} spec.height 天花板離地板多高
 * @param {number} spec.wainscot 腰板高度
 * @param {{ x: number, width: number, height: number }} spec.door 前牆的門洞（x 是建築座標）
 * @param {{ x: number, y: number, width: number, height: number }[]} spec.windows 前牆的窗戶（y 是中心離地板多高）
 * @param {{ wallpaper: string[], wainscot: string, trim?: string, ceiling?: string }} spec.colors trim、ceiling 省略時用 style.js 的共用顏色
 * @param {{ x: number, z: number }} spec.tile 地板每一格（木條或地磚）的大小
 * @param {(i: number, j: number) => string} spec.floorColor 地板第 i 欄、第 j 列的顏色
 * @returns 建築自己座標的碰撞、地板、室內空間（見 entrances.js 的 room）
 */
export function addRoom(builder, { halfWidth, halfDepth, floor, height, wainscot, door, windows, colors, tile, floorColor }) {
  const c = interiorConfig
  const T = c.wallThickness
  const trim = c.trim
  const trimColor = colors.trim ?? styleConfig.interiors.trim
  const innerX = halfWidth - T
  const innerZ = halfDepth - T
  const floorY = floor + c.floorLift

  // 每面牆用自己的座標：原點在牆內面的中間、地板高度，+Z 朝室內，x 沿著牆（前牆的 x 和建築相反）
  // 前後牆多伸出一個牆厚，把轉角包起來
  const doorHole = { x0: -door.x - door.width / 2, x1: -door.x + door.width / 2, y0: 0, y1: door.height }
  const walls = [
    { at: { x: 0, z: -innerZ, ry: 0 }, half: innerX, extend: T, holes: [], windows: [] }, // 後牆
    {
      at: { x: 0, z: innerZ, ry: Math.PI },
      half: innerX,
      extend: T,
      holes: [doorHole],
      windows: windows.map((w) => ({ ...w, x: -w.x })),
    }, // 前牆
    { at: { x: -innerX, z: 0, ry: Math.PI / 2 }, half: innerZ, extend: 0, holes: [], windows: [] }, // 左牆
    { at: { x: innerX, z: 0, ry: -Math.PI / 2 }, half: innerZ, extend: 0, holes: [], windows: [] }, // 右牆
  ]

  const colliders = []
  for (const wall of walls) {
    const { half, holes } = wall
    const windowRects = wall.windows.map((w) => ({
      x0: w.x - w.width / 2 - trim.casing,
      x1: w.x + w.width / 2 + trim.casing,
      y0: w.y - w.height / 2 - trim.casing,
      y1: w.y + w.height / 2 + trim.casing,
    }))
    const trimHoles = [...holes, ...windowRects] // 腰線、踢腳板遇到門和窗就斷開
    builder.begin({ ...wall.at, y: floorY })

    // 牆身：門洞邊看得到牆的厚度，用線板的顏色
    for (const p of cutRect({ x0: -half - wall.extend, x1: half + wall.extend, y0: 0, y1: height }, holes)) {
      addSlab(builder, p, T, -T / 2, trimColor)
      if (p.y0 === 0) {
        const box = { type: 'box', x: (p.x0 + p.x1) / 2, z: -T / 2, halfWidth: (p.x1 - p.x0) / 2, halfDepth: T / 2 }
        colliders.push(...placeColliders([box], wall.at))
      }
    }
    // 下半部腰板、上半部條紋壁紙（條紋對齊整面牆，門洞兩邊才接得起來）
    for (const p of cutRect({ x0: -half, x1: half, y0: 0, y1: wainscot }, holes)) addPlane(builder, p, colors.wainscot, FACE_LIFT)
    for (const p of cutRect({ x0: -half, x1: half, y0: wainscot, y1: height }, holes)) {
      addGrid(builder, p, { x: c.wallStripe, y: height }, (i) => pick(colors.wallpaper, i), { origin: { x: -half, y: 0 }, z: FACE_LIFT })
    }
    // 線板：踢腳板、腰線、天花板線板、門框
    for (const p of cutRect({ x0: -half, x1: half, y0: 0, y1: trim.base }, trimHoles)) {
      addSlab(builder, p, trim.proud, trim.proud / 2, trimColor)
    }
    for (const p of cutRect({ x0: -half, x1: half, y0: wainscot - trim.rail / 2, y1: wainscot + trim.rail / 2 }, trimHoles)) {
      addSlab(builder, p, trim.proud, trim.proud / 2, trimColor)
    }
    addSlab(builder, { x0: -half, x1: half, y0: height - trim.crown, y1: height }, trim.proud, trim.proud / 2, trimColor)
    for (const hole of holes) addFrame(builder, hole, trimColor, false)
    // 窗戶：從室內看出去的玻璃（白天亮、夜晚深藍）、窗框、十字窗格
    for (const w of wall.windows) {
      const r = { x0: w.x - w.width / 2, x1: w.x + w.width / 2, y0: w.y - w.height / 2, y1: w.y + w.height / 2 }
      builder.pane(new THREE.PlaneGeometry(w.width, w.height), { x: w.x, y: w.y, z: PANE_LIFT })
      addFrame(builder, r, trimColor, true)
      addSlab(builder, { ...r, x0: w.x - MUNTIN.width / 2, x1: w.x + MUNTIN.width / 2 }, MUNTIN.depth, MUNTIN.depth / 2, trimColor)
      addSlab(builder, { ...r, y0: w.y - MUNTIN.width / 2, y1: w.y + MUNTIN.width / 2 }, MUNTIN.depth, MUNTIN.depth / 2, trimColor)
    }
    builder.end()
  }

  // 地板延伸到門口那面外牆（門洞下面也有地板）；平面的 y 是建築的 -z
  builder.begin({ y: floorY, rx: -Math.PI / 2 })
  addGrid(builder, { x0: -innerX, x1: innerX, y0: -halfDepth, y1: innerZ }, { x: tile.x, y: tile.z }, floorColor)
  builder.end()
  builder.solid(new THREE.PlaneGeometry(innerX * 2, innerZ * 2), colors.ceiling ?? styleConfig.interiors.ceiling, { y: floorY + height, rx: Math.PI / 2 })

  return {
    colliders,
    floors: [
      {
        type: 'box',
        x: 0,
        z: (halfDepth - innerZ) / 2,
        halfWidth: innerX,
        halfDepth: (halfDepth + innerZ) / 2,
        heightBack: floorY,
        heightFront: floorY,
      },
    ],
    room: { minX: -innerX, maxX: innerX, back: -innerZ, front: innerZ, facade: halfDepth, floor: floorY, ceiling: floorY + height },
  }
}

/**
 * 平面上的格子（條紋、地磚、地毯）：rect 是目前座標系 XY 平面上的範圍，從 origin 開始每 cell 切一格，
 * colorOf(i, j) 決定第 i 欄、第 j 列的顏色；平面朝 +Z、浮在 z
 */
export function addGrid(builder, rect, cell, colorOf, { origin = { x: rect.x0, y: rect.y0 }, z = 0 } = {}) {
  for (let i = Math.floor((rect.x0 - origin.x) / cell.x + EPSILON); origin.x + i * cell.x < rect.x1 - EPSILON; i++) {
    const x0 = Math.max(rect.x0, origin.x + i * cell.x)
    const x1 = Math.min(rect.x1, origin.x + (i + 1) * cell.x)
    for (let j = Math.floor((rect.y0 - origin.y) / cell.y + EPSILON); origin.y + j * cell.y < rect.y1 - EPSILON; j++) {
      const y0 = Math.max(rect.y0, origin.y + j * cell.y)
      const y1 = Math.min(rect.y1, origin.y + (j + 1) * cell.y)
      addPlane(builder, { x0, x1, y0, y1 }, colorOf(i, j), z)
    }
  }
}

/**
 * 小聖誕樹：樹下的布、樹幹、三層樹葉、繞圈的燈串、樹頂星星、禮物；吊飾留給階段 5
 * @param {{ x: number, z: number, height: number, radius: number, bulbs: number, turns: number }} t
 * @param {() => number} random
 * @returns 碰撞物（目前座標系）
 */
export function addTree(builder, t, random) {
  const colors = styleConfig.interiors
  builder.begin({ x: t.x, z: t.z })
  const skirt = t.radius * SKIRT.radius
  builder.solid(new THREE.CylinderGeometry(skirt, skirt, SKIRT.height, SKIRT.sides), colors.treeSkirt, { y: SKIRT.height / 2 })
  const trunkHeight = TREE_TIERS[0].base * t.height + SKIRT.height
  const trunk = t.radius * TRUNK.radius
  builder.solid(new THREE.CylinderGeometry(trunk, trunk, trunkHeight * 2, TRUNK.sides), styleConfig.trunkColor, { y: trunkHeight })
  for (const tier of TREE_TIERS) {
    const height = tier.height * t.height
    builder.solid(new THREE.ConeGeometry(tier.radius * t.radius, height, TREE_SIDES), colors.treeGreen, {
      y: tier.base * t.height + height / 2,
    })
  }

  // 燈串：由下往上繞圈，貼著樹葉的外輪廓
  const outline = treeOutline(t)
  for (let i = 0; i < t.bulbs; i++) {
    const f = i / (t.bulbs - 1)
    const y = (TREE_LIGHTS.from + f * (TREE_LIGHTS.to - TREE_LIGHTS.from)) * t.height
    const angle = f * t.turns * Math.PI * 2
    const r = outline(y) + TREE_LIGHTS.out
    builder.bulb(Math.sin(angle) * r, y, -Math.cos(angle) * r, pick(styleConfig.town.bulbs, i))
  }

  // 樹頂星星（夜晚有光暈）
  const outer = TREE_STAR.outer * t.height
  const starY = t.height + outer * TREE_STAR.lift
  builder.solid(starGeometry(outer, TREE_STAR.inner * t.height, outer * TREE_STAR.depth), colors.star, { y: starY })
  builder.halo(0, starY, 0, TREE_STAR.halo * t.height)

  // 樹下的禮物
  for (let i = 0; i < TREE_GIFTS.count; i++) {
    const size = t.radius * TREE_GIFTS.size
    const height = size * TREE_GIFTS.height
    const angle = ((i + random()) / TREE_GIFTS.count) * Math.PI * 2
    const ring = t.radius * TREE_GIFTS.ring
    const box = pick(colors.gifts, i)
    const ribbon = pick(colors.gifts, i + 1)
    const wrap = size + TREE_GIFTS.proud * 2
    builder.begin({ x: Math.sin(angle) * ring, z: -Math.cos(angle) * ring, ry: random() * Math.PI })
    builder.solid(new THREE.BoxGeometry(size, height, size), box, { y: height / 2 })
    builder.solid(new THREE.BoxGeometry(size * TREE_GIFTS.ribbon, height + TREE_GIFTS.proud, wrap), ribbon, { y: height / 2 })
    builder.solid(new THREE.BoxGeometry(wrap, height + TREE_GIFTS.proud, size * TREE_GIFTS.ribbon), ribbon, { y: height / 2 })
    builder.end()
  }
  builder.end()
  return [{ type: 'circle', x: t.x, z: t.z, r: t.radius * TREE_COLLIDER }]
}

/**
 * 爐火：幾道會晃動、自己發亮的火焰，夜晚的光暈，照亮地面的暖光（亮度用 time.js 的 fireGlow）
 * object 的原點在火焰底部中間；glow 是地上的暖光，由呼叫的人擺位置
 */
export function createFire({ width, height, glowRadius, haloSize }) {
  const f = interiorConfig.fire
  const materials = styleConfig.interiors.flames.map((color) => new THREE.MeshBasicMaterial({ color, ...SELF_LIT }))
  const geometry = new THREE.ConeGeometry(1, 1, FLAME_SIDES).translate(0, 1 / 2, 0) // 底部在原點、高 1
  const object = new THREE.Group()
  const tongues = []
  for (let i = 0; i < f.tongues; i++) {
    const tongue = new THREE.Group()
    const offset = f.tongues > 1 ? i / (f.tongues - 1) - 1 / 2 : 0 // -0.5～0.5
    tongue.position.x = offset * width
    const tall = offset === 0 ? height : height * FLAME_SIDE_HEIGHT
    // 外、中、內三層：小的那層往前（+Z）挪，正面才凸出來、看得到
    const depth = f.radius * FLAME_FLATTEN
    FLAME_LAYERS.forEach((size, layer) => {
      const mesh = new THREE.Mesh(geometry, materials[layer])
      mesh.scale.set(f.radius * size, tall * size, depth * size)
      mesh.position.z = depth * (1 - size + FLAME_LAYER_GAP * layer)
      tongue.add(mesh)
    })
    object.add(tongue)
    tongues.push(tongue)
  }
  const halo = createHalos([0, height / 2, 0], haloSize)
  object.add(halo)
  const glow = createGroundGlow(glowRadius, 'fireGlow')

  return {
    object,
    glow,
    /** 每一格：火焰忽高忽低，地上的暖光跟著明暗 */
    update(elapsed) {
      let total = 0
      tongues.forEach((tongue, i) => {
        const t = elapsed * f.speed + i * FLICKER_PHASE
        const amount = 1 + f.flicker * Math.sin(t) * Math.sin(t * FLICKER_RATIO)
        tongue.scale.y = amount
        total += amount
      })
      glow.material.opacity = nightValue('fireGlow') * (total / tongues.length)
      glow.material.visible = glow.material.opacity > GLOW_HIDDEN
    },
    dispose() {
      geometry.dispose()
      for (const material of materials) material.dispose()
      halo.geometry.dispose()
      releaseNight(halo.material)
      glow.geometry.dispose()
      releaseNight(glow.material)
    },
  }
}

/** 從天花板垂下的吊燈：電線、黃銅燈罩、會亮的燈泡（夜晚有光暈）；top 是天花板高度 */
export function addPendant(builder, { x, z, top, drop, radius }) {
  const colors = styleConfig.interiors
  builder.solid(new THREE.CylinderGeometry(CORD.radius, CORD.radius, drop, CORD.sides), styleConfig.town.iron, { x, y: top - drop / 2, z })
  const shadeHeight = radius * SHADE.height
  const bottom = top - drop - shadeHeight
  builder.solid(new THREE.ConeGeometry(radius, shadeHeight, SHADE.sides), colors.brass, { x, y: bottom + shadeHeight / 2, z })
  const bulb = radius * SHADE.bulb
  builder.lamp(new THREE.SphereGeometry(bulb, SHADE.sides, SHADE.sides / 2), { x, y: bottom, z })
  builder.halo(x, bottom, z, SHADE.halo)
}

/**
 * 圓桌和左右兩張面向桌子的椅子；cloth 是桌巾顏色（沒給就不鋪）
 * @returns 碰撞物（目前座標系）
 */
export function addTable(builder, { x, z, radius, height, chairGap }, cloth) {
  const colors = styleConfig.interiors
  builder.begin({ x, z })
  builder.solid(new THREE.CylinderGeometry(radius, radius, TABLE.top, TABLE.sides), colors.wood, { y: height - TABLE.top / 2 })
  builder.solid(new THREE.CylinderGeometry(TABLE.pedestal, TABLE.pedestal, height, TABLE.sides), colors.darkWood, { y: height / 2 })
  builder.solid(new THREE.CylinderGeometry(TABLE.foot, TABLE.foot, TABLE.footHeight, TABLE.sides), colors.darkWood, {
    y: TABLE.footHeight / 2,
  })
  if (cloth) {
    const r = radius + CLOTH.overhang
    builder.solid(new THREE.CylinderGeometry(r, r, CLOTH.drop, TABLE.sides), cloth, { y: height + CLOTH.lift - CLOTH.drop / 2 })
  }
  for (const side of [-1, 1]) {
    builder.begin({ x: side * chairGap, ry: (-side * Math.PI) / 2 }) // 椅子正面朝 +Z，轉向桌子
    addChair(builder)
    builder.end()
  }
  builder.end()
  return [
    { type: 'circle', x, z, r: radius },
    ...[-1, 1].map((side) => ({ type: 'circle', x: x + side * chairGap, z, r: CHAIR.collider })),
  ]
}

/** 還沒點的蠟燭（階段 5 才點）：黃銅燭台＋蠟燭；回傳燭芯的位置（builder 最外層的座標） */
export function addCandle(builder, x, y, z) {
  const colors = styleConfig.interiors
  builder.solid(new THREE.CylinderGeometry(CANDLE.holder, CANDLE.holder, CANDLE.holderHeight, CANDLE.sides), colors.brass, {
    x,
    y: y + CANDLE.holderHeight / 2,
    z,
  })
  builder.solid(new THREE.CylinderGeometry(CANDLE.radius, CANDLE.radius, CANDLE.height, CANDLE.sides), colors.candle, {
    x,
    y: y + CANDLE.holderHeight + CANDLE.height / 2,
    z,
  })
  return builder.point(x, y + CANDLE.holderHeight + CANDLE.height, z)
}

/** 燈泡閃爍：每顆燈泡的亮度各自在 twinkle.min～1 之間變化；回傳每格呼叫的 update(elapsed) */
export function createTwinkle(built, random) {
  if (!built.bulbs) return () => {}
  const phases = built.bulbColors.map(() => random() * Math.PI * 2)
  const color = new THREE.Color()
  return (elapsed) => {
    const { speed, min } = interiorConfig.twinkle
    for (let i = 0; i < phases.length; i++) {
      const wave = (Math.sin(elapsed * speed + phases[i]) + 1) / 2
      built.bulbs.setColorAt(i, color.copy(built.bulbColors[i]).multiplyScalar(min + (1 - min) * wave))
    }
    built.bulbs.instanceColor.needsUpdate = true
  }
}

function addChair(builder) {
  const c = CHAIR
  const wood = styleConfig.interiors.wood
  const inset = c.seat / 2 - c.leg / 2
  builder.solid(new THREE.BoxGeometry(c.seat, c.thickness, c.seat), wood, { y: c.height })
  for (const lx of [-1, 1]) {
    for (const lz of [-1, 1]) {
      builder.solid(new THREE.BoxGeometry(c.leg, c.height, c.leg), wood, { x: lx * inset, y: c.height / 2, z: lz * inset })
    }
  }
  builder.solid(new THREE.BoxGeometry(c.seat, c.back, c.thickness), wood, {
    y: c.height + c.back / 2,
    z: -c.seat / 2 + c.thickness / 2,
  })
}

// 長方形扣掉洞之後剩下的幾塊（長方形、洞都是 { x0, x1, y0, y1 }）
function cutRect(rect, holes) {
  let pieces = [rect]
  for (const h of holes) {
    const next = []
    for (const p of pieces) {
      const x0 = Math.max(p.x0, h.x0)
      const x1 = Math.min(p.x1, h.x1)
      const y0 = Math.max(p.y0, h.y0)
      const y1 = Math.min(p.y1, h.y1)
      if (x0 >= x1 || y0 >= y1) {
        next.push(p)
        continue
      }
      if (p.x0 < x0) next.push({ ...p, x1: x0 })
      if (x1 < p.x1) next.push({ ...p, x0: x1 })
      if (p.y0 < y0) next.push({ x0, x1, y0: p.y0, y1: y0 })
      if (y1 < p.y1) next.push({ x0, x1, y0: y1, y1: p.y1 })
    }
    pieces = next
  }
  return pieces
}

// 長方形的板子：在 XY 平面上的 rect，厚 depth，中心在 z
function addSlab(builder, r, depth, z, color) {
  builder.solid(new THREE.BoxGeometry(r.x1 - r.x0, r.y1 - r.y0, depth), color, { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2, z })
}

function addPlane(builder, r, color, z) {
  builder.solid(new THREE.PlaneGeometry(r.x1 - r.x0, r.y1 - r.y0), color, { x: (r.x0 + r.x1) / 2, y: (r.y0 + r.y1) / 2, z })
}

// 門框、窗框：左右和上面三條（bottom 為 true 時下面也有，當窗台）
function addFrame(builder, r, color, bottom) {
  const { casing, proud } = interiorConfig.trim
  const y0 = bottom ? r.y0 - casing : r.y0
  addSlab(builder, { x0: r.x0 - casing, x1: r.x0, y0, y1: r.y1 + casing }, proud, proud / 2, color)
  addSlab(builder, { x0: r.x1, x1: r.x1 + casing, y0, y1: r.y1 + casing }, proud, proud / 2, color)
  addSlab(builder, { x0: r.x0, x1: r.x1, y0: r.y1, y1: r.y1 + casing }, proud, proud / 2, color)
  if (bottom) addSlab(builder, { x0: r.x0, x1: r.x1, y0: r.y0 - casing, y1: r.y0 }, proud, proud / 2, color)
}

// 五角星（立體），中心在原點、正面朝 +Z
function starGeometry(outer, inner, depth) {
  const shape = new THREE.Shape()
  const corners = TREE_STAR.points * 2
  for (let i = 0; i < corners; i++) {
    const r = i % 2 ? inner : outer
    const angle = (i / corners) * Math.PI * 2 + Math.PI / 2
    if (i === 0) shape.moveTo(Math.cos(angle) * r, Math.sin(angle) * r)
    else shape.lineTo(Math.cos(angle) * r, Math.sin(angle) * r)
  }
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2)
}
