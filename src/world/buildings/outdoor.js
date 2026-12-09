// 外圈區域的共用零件（階段 4）：入口拱門、木頭圍籬、路燈、長椅、雪人、小聖誕樹
// 位置都在「目前的座標系」（區域的座標，見 outer.js）；回傳的碰撞物也是區域的座標
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { outerConfig } from '../../config/outer.js'
import { styleConfig } from '../../config/style.js'
import { townConfig } from '../../config/town.js'
import { paintGeometry } from '../materials.js'
import { addLamp } from '../streetLights.js'
import { addBulbString, paintStripes } from './kit.js'

const POST_SIDES = 12
const BEAM = { height: 0.5, depth: 0.5, overhang: 0.5 } // 拱門的橫樑（overhang：超出柱子多少）
const POST_CAP = { radius: 0.4, segments: 12 } // 柱子頂端的圓球
const CANDY = { stripe: 0.3, pitch: 0.9, segmentHeight: 0.12 } // 拐杖糖條紋：寬度、繞一圈升高多少；柱子每段的高度（條紋才清楚）
const SIGN_LIFT = 0.12 // 招牌底部離橫樑多高
const GARLAND = { radius: 0.2, tube: 0.13, beads: 14 } // 橫樑上的松枝（一串綠色圓球）
const BULB_SAG = 0.35 // 燈串中間下垂多少
const FENCE = { post: 0.14, rail: 0.08, railHeights: [0.45, 0.9], depth: 0.3 } // 圍籬：柱子粗細、橫木粗細與高度（佔圍籬高度的比例）、碰撞的厚度
const BENCH = { width: 1.8, depth: 0.5, seat: 0.45, back: 0.5, slat: 0.06, leg: 0.08 }
const SNOWMAN = {
  balls: [
    { radius: 0.62, y: 0.5 },
    { radius: 0.45, y: 1.28 },
    { radius: 0.32, y: 1.86 },
  ],
  segments: 14,
  eye: { radius: 0.045, spread: 0.11, lift: 0.08 },
  nose: { radius: 0.06, length: 0.32 },
  buttons: { count: 3, from: 0.5, step: 0.4 }, // 鈕扣：從身體中心往上 from、每顆往下 step（佔身體半徑的比例）
  scarf: { radius: 0.34, tube: 0.08, y: 1.6 },
  hat: { radius: 0.24, height: 0.34, brim: 0.36, brimHeight: 0.05, lift: 0.8 }, // lift：帽子底部在頭的哪裡（佔頭半徑的比例）
  arm: { length: 0.9, radius: 0.03, angle: 0.9, sides: 5 },
}
const SIGNPOST = { post: 0.12, height: 2.4, width: 3.4, signHeight: 0.7, spread: 0.42 } // 路牌：柱子、高度、招牌大小、柱子離中線多遠（佔招牌寬度）
const FIR = { sides: 9, tiers: [{ radius: 1.15, height: 1.6, base: 0.35 }, { radius: 0.85, height: 1.35, base: 1.15 }, { radius: 0.55, height: 1.1, base: 1.85 }] }
const FIR_SNOW = { radius: 0.3, height: 0.45, rise: 0.2 } // 樹頂的雪（rise：比樹尖高多少，佔雪的高度）
const FIR_TRUNK = { radius: 0.14, height: 0.5 }

/**
 * 入口的拱門：兩根柱子＋橫樑，招牌放在橫樑上面、面向 +Z（從中心那邊走過來看得到），橫樑上有松枝和燈串
 * @param {object} builder
 * @param {string} text 招牌文字（英文，從 places.js 來）
 * @param {object} options
 * @param {'wood' | 'candy'} [options.style] 柱子：木頭／拐杖糖條紋
 * @param {{ x?: number, z: number }} options.at 拱門中間的位置（區域的座標）
 * @returns {object[]} 碰撞物（兩根柱子）
 */
export function addArch(builder, text, { style = 'wood', at }) {
  const a = outerConfig.arch
  const colors = styleConfig.outer
  const half = a.width / 2
  const x0 = at.x ?? 0
  builder.begin({ x: x0, z: at.z })
  for (const side of [-1, 1]) {
    if (style === 'candy') {
      const post = new THREE.CylinderGeometry(a.postRadius, a.postRadius, a.height, POST_SIDES, Math.ceil(a.height / CANDY.segmentHeight))
      const striped = paintStripes(post, styleConfig.town.candyStripes, (x, y, z) => (y + (Math.atan2(x, z) / (Math.PI * 2)) * CANDY.pitch) / CANDY.stripe)
      builder.solid(striped, null, { x: side * half, y: a.height / 2 })
    } else {
      builder.solid(new THREE.CylinderGeometry(a.postRadius, a.postRadius, a.height, POST_SIDES), colors.wood, { x: side * half, y: a.height / 2 })
    }
    builder.solid(new THREE.SphereGeometry(POST_CAP.radius, POST_CAP.segments, POST_CAP.segments / 2), styleConfig.town.gold, {
      x: side * half,
      y: a.height + BEAM.height / 2,
    })
  }
  const beamY = a.height - BEAM.height / 2
  builder.solid(new THREE.BoxGeometry(a.width + BEAM.overhang * 2, BEAM.height, BEAM.depth), style === 'candy' ? styleConfig.town.red : colors.darkWood, {
    y: beamY,
  })
  for (let i = 0; i < GARLAND.beads; i++) {
    const x = -half + (a.width * i) / (GARLAND.beads - 1)
    builder.solid(new THREE.SphereGeometry(GARLAND.radius, POST_CAP.segments / 2, POST_CAP.segments / 4), colors.archGarland, {
      x,
      y: a.height - BEAM.height,
      z: BEAM.depth / 2,
    })
  }
  addBulbString(builder, { x: -half, y: a.height - BEAM.height - GARLAND.radius, z: BEAM.depth / 2 + GARLAND.radius }, { x: half, y: a.height - BEAM.height - GARLAND.radius, z: BEAM.depth / 2 + GARLAND.radius }, BULB_SAG)
  builder.sign(text, { width: a.signWidth, height: a.signHeight }, { y: a.height + SIGN_LIFT + a.signHeight / 2, z: -BEAM.depth / 4 })
  builder.end()
  return [-1, 1].map((side) => ({ type: 'circle', x: x0 + side * half, z: at.z, r: a.postRadius }))
}

/**
 * 木頭圍籬：從 from 拉到 to（{ x, z }），每隔 postSpacing 一根柱子、兩條橫木
 * @returns {object} 碰撞物（細長的方形）
 */
export function addFence(builder, from, to, { height, postSpacing }) {
  const color = styleConfig.outer.wood
  const dx = to.x - from.x
  const dz = to.z - from.z
  const length = Math.hypot(dx, dz)
  const ry = Math.atan2(-dz, dx) // 圍籬的方向轉到 X 軸
  const posts = Math.max(2, Math.round(length / postSpacing) + 1)
  builder.begin({ x: (from.x + to.x) / 2, z: (from.z + to.z) / 2, ry })
  for (let i = 0; i < posts; i++) {
    builder.solid(new THREE.BoxGeometry(FENCE.post, height, FENCE.post), color, { x: -length / 2 + (length * i) / (posts - 1), y: height / 2 })
  }
  for (const share of FENCE.railHeights) {
    builder.solid(new THREE.BoxGeometry(length, FENCE.rail, FENCE.rail), color, { y: height * share })
  }
  builder.end()
  return { type: 'box', x: (from.x + to.x) / 2, z: (from.z + to.z) / 2, halfWidth: length / 2, halfDepth: FENCE.depth / 2, rotation: ry }
}

/** 路燈（和市區的一樣）；回傳碰撞物 */
export function addLampPost(builder, x, z) {
  builder.begin({ x, z })
  addLamp(builder)
  builder.end()
  return { type: 'circle', x, z, r: townConfig.streetLights.colliderRadius }
}

/** 長椅（at：位置與方向 { x, z, ry }，椅背在 -Z 那邊）；回傳碰撞物 */
export function addBench(builder, at) {
  const color = styleConfig.outer.wood
  const iron = styleConfig.town.iron
  builder.begin(at)
  builder.solid(new THREE.BoxGeometry(BENCH.width, BENCH.slat, BENCH.depth), color, { y: BENCH.seat })
  builder.solid(new THREE.BoxGeometry(BENCH.width, BENCH.back, BENCH.slat), color, { y: BENCH.seat + BENCH.back / 2, z: -BENCH.depth / 2 })
  for (const side of [-1, 1]) {
    builder.solid(new THREE.BoxGeometry(BENCH.leg, BENCH.seat, BENCH.depth), iron, { x: (side * (BENCH.width - BENCH.leg)) / 2, y: BENCH.seat / 2 })
  }
  builder.end()
  return { type: 'box', x: at.x, z: at.z, halfWidth: BENCH.width / 2, halfDepth: BENCH.depth / 2, rotation: at.ry ?? 0 }
}

/** 路牌（湖邊、港口的入口）：兩根木柱撐著招牌，面向 +Z（走過來的人）；at：{ x, y?, z }；回傳碰撞物 */
export function addSignpost(builder, text, at) {
  const s = SIGNPOST
  const color = styleConfig.outer.wood
  builder.begin({ x: at.x, y: at.y ?? 0, z: at.z })
  for (const side of [-1, 1]) {
    builder.solid(new THREE.BoxGeometry(s.post, s.height, s.post), color, { x: side * s.width * s.spread, y: s.height / 2 })
  }
  builder.sign(text, { width: s.width, height: s.signHeight }, { y: s.height - s.signHeight / 2, z: s.post / 2 })
  builder.end()
  return { type: 'box', x: at.x, z: at.z, halfWidth: s.width / 2, halfDepth: s.post }
}

/** 雪人（at：位置與方向，臉朝 +Z）；回傳碰撞物 */
export function addSnowman(builder, at) {
  const s = SNOWMAN
  const c = styleConfig.outer.snowman
  const seg = s.segments
  builder.begin(at)
  for (const ball of s.balls) builder.solid(new THREE.SphereGeometry(ball.radius, seg, seg / 2), c.snow, { y: ball.y })
  const head = s.balls[s.balls.length - 1]
  const body = s.balls[1]
  for (const side of [-1, 1]) {
    builder.solid(new THREE.SphereGeometry(s.eye.radius, seg / 2, seg / 4), c.coal, {
      x: side * s.eye.spread,
      y: head.y + s.eye.lift,
      z: head.radius * Math.cos(Math.asin(s.eye.spread / head.radius)),
    })
    // 樹枝手臂
    builder.solid(new THREE.CylinderGeometry(s.arm.radius, s.arm.radius, s.arm.length, s.arm.sides), styleConfig.outer.darkWood, {
      x: side * (body.radius + (s.arm.length / 2) * Math.sin(s.arm.angle)),
      y: body.y + (s.arm.length / 2) * Math.cos(s.arm.angle),
      rz: -side * s.arm.angle,
    })
  }
  builder.solid(new THREE.ConeGeometry(s.nose.radius, s.nose.length, seg / 2), c.carrot, { y: head.y, z: head.radius + s.nose.length / 2, rx: Math.PI / 2 })
  for (let i = 0; i < s.buttons.count; i++) {
    const y = body.y + body.radius * (s.buttons.from - i * s.buttons.step)
    builder.solid(new THREE.SphereGeometry(s.eye.radius, seg / 2, seg / 4), c.coal, { y, z: Math.sqrt(Math.max(0, body.radius ** 2 - (y - body.y) ** 2)) })
  }
  builder.solid(new THREE.TorusGeometry(s.scarf.radius, s.scarf.tube, seg / 2, seg), c.scarf, { y: s.scarf.y, rx: Math.PI / 2 })
  const hatBase = head.y + head.radius * s.hat.lift
  builder.solid(new THREE.CylinderGeometry(s.hat.brim, s.hat.brim, s.hat.brimHeight, seg), c.hat, { y: hatBase })
  builder.solid(new THREE.CylinderGeometry(s.hat.radius, s.hat.radius, s.hat.height, seg), c.hat, { y: hatBase + s.hat.height / 2 })
  builder.end()
  return { type: 'circle', x: at.x, z: at.z, r: s.balls[0].radius }
}

/**
 * 小聖誕樹（農場田裡、裝飾）：三層樹葉＋樹頂的雪＋樹幹，合併成一個幾何（頂點色），高約 3 公尺
 * 原點在樹幹底部；用 InstancedMesh 一次畫很多棵
 */
export function createFirGeometry() {
  const colors = styleConfig.outer
  const parts = []
  FIR.tiers.forEach((tier, i) => {
    const cone = new THREE.ConeGeometry(tier.radius, tier.height, FIR.sides)
    cone.translate(0, tier.base + tier.height / 2, 0)
    parts.push(paintGeometry(cone, i === 0 ? colors.firShade : colors.firGreen))
  })
  const top = FIR.tiers[FIR.tiers.length - 1]
  const snow = new THREE.ConeGeometry(FIR_SNOW.radius, FIR_SNOW.height, FIR.sides)
  snow.translate(0, top.base + top.height - FIR_SNOW.height / 2 + FIR_SNOW.height * FIR_SNOW.rise, 0)
  parts.push(paintGeometry(snow, styleConfig.pineSnowColor))
  const trunk = new THREE.CylinderGeometry(FIR_TRUNK.radius, FIR_TRUNK.radius, FIR_TRUNK.height, FIR.sides)
  trunk.translate(0, FIR_TRUNK.height / 2, 0)
  parts.push(paintGeometry(trunk, styleConfig.trunkColor))
  const merged = mergeGeometries(parts) // 零件都有索引，可以直接合併
  for (const g of parts) g.dispose()
  return merged
}

/** 小聖誕樹的高度（樹頂，大小為 1 時） */
export function firHeight() {
  const top = FIR.tiers[FIR.tiers.length - 1]
  return top.base + top.height
}

/** 小聖誕樹的外形（大小為 1 時）：最下層樹葉的半徑與底部高度、樹頂高度；在樹上掛燈泡用 */
export function firOutline() {
  const bottom = FIR.tiers[0]
  return { radius: bottom.radius, base: bottom.base, top: firHeight() }
}
