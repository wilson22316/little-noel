// 外圈區域的木造建築（階段 4）：滑雪場的山腳小木屋、湖邊的原木小屋、農場的紅色穀倉、港口的港務所
// 建築的正面朝 +Z、原點在地面上的中心；回傳自己座標系的碰撞物（有些另外回傳地板）
import * as THREE from 'three'
import { styleConfig } from '../../config/style.js'
import { addBulbString, shade } from './kit.js'

const ROOF = { thickness: 0.3, overhang: 0.6, snow: 0.18 } // 屋頂板的厚度、超出牆多少、上面的積雪厚度
const GABLE_DEPTH = 0.2 // 山牆三角形的厚度
const BASE = { height: 0.6, proud: 0.15 } // 石頭基座：高度、比牆凸出多少
const FRAME = 0.2 // 窗框、門框比開口大多少
const FRAME_DEPTH = 0.1
const GLASS_LIFT = 0.03 // 玻璃、門板在牆面前面一點點
const WREATH = { radius: 0.38, tube: 0.12, segments: 16, onDoor: 0.76 } // onDoor：掛在門的哪個高度（佔門高的比例）
const BOW = 0.12 // 花圈上的蝴蝶結
const BULB_SAG = 0.2
const CENTROID = 1 / 3 // 三角形的重心在底邊往上 1/3 高的地方
const INNER_SHADE = 0.8 // 原木牆裡面的實心盒子比原木暗一點
const DOOR_SHADE = 0.85 // 穀倉門板比牆暗一點

// 山腳小木屋（A 字形屋頂）
const LODGE = {
  door: { width: 1.6, height: 2.4 },
  windows: { x: 3.6, y: 1.9, width: 1.8, height: 1.5 }, // 門兩邊的窗
  gableWindow: 0.55, // 山牆上的三角窗（佔山牆的比例）
  sign: { width: 3.6, height: 0.7, y: 3.0 },
  chimney: { x: -2.6, z: -2, size: 0.9, above: 1.4 }, // above：煙囪頂比那個位置的屋頂高多少
  rack: { x: 3.6, out: 0.9, width: 2.4, height: 1.3, pairs: 4, skiLength: 1.7, skiWidth: 0.09, skiGap: 0.7, lean: 0.12 }, // 門口的滑雪板架（skiGap：一雙板子左右離多遠，佔板寬；lean：往後靠的角度）
}
// 原木小屋
const CABIN = {
  logs: 7, // 每面牆幾根原木
  overlap: 0.35, // 原木在牆角超出多少
  logSides: 8,
  door: { width: 1.2, height: 2.1 },
  windows: { x: 2.4, y: 1.5, width: 1.1, height: 1.0 },
  shutter: 0.45, // 窗戶兩邊的板子（佔窗寬的比例）
  porch: { depth: 1.8, height: 0.25, post: 0.15 },
  chimney: { x: 2.6, size: 0.9, rise: 0.8 }, // 靠在後牆外面；rise：煙囪頂在屋簷以上、屋頂高度的幾成
  firewood: { x: -3.2, logs: [4, 3, 2], length: 0.9, radius: 0.14, rowStep: 1.8 }, // 門廊旁的柴堆（每層幾根；rowStep：每層升高幾個半徑）
  lantern: { x: 1.0, y: 2.1, size: 0.22, tall: 1.4, halo: 2.2 }, // tall：燈罩的高是寬的幾倍
}
// 紅色穀倉
const BARN = {
  door: { width: 3.6, height: 3.4 }, // 大門（兩扇，上面有白色 X 交叉的木條）
  brace: 0.14, // 白色木條的寬度
  loft: { width: 1.6, height: 1.4, y: 5.2, wreathLift: 1.6 }, // 山牆上的乾草門（wreathLift：花圈在乾草門上方幾個花圈半徑）
  sign: { width: 4.4, height: 0.8, y: 3.9 },
  trim: 0.2, // 牆角的白色木條
}
// 港務所
const OFFICE = {
  door: { width: 1.4, height: 2.4, x: -2.6 },
  windows: [
    { x: 0.6, y: 2.2, width: 1.6, height: 1.4 },
    { x: 3.2, y: 2.2, width: 1.6, height: 1.4 },
  ],
  sign: { width: 5, height: 0.9, y: 4.0 },
  lifeRing: { x: -0.9, y: 2.3, radius: 0.42, tube: 0.12, segments: 16 },
}

/**
 * 斜屋頂（屋脊沿著目前座標系的 Z 軸）：兩片屋頂板加上積雪，前後兩面三角形的山牆
 * @param {object} p
 * @param {number} p.span 兩邊牆的距離；p.length 屋脊多長；p.rise 屋脊比牆頂高多少；p.baseY 牆頂的高度
 */
function addGableRoof(builder, { span, length, rise, baseY, roofColor, gableColor }) {
  const half = span / 2
  const angle = Math.atan2(rise, half)
  const slope = Math.hypot(half, rise) + ROOF.overhang
  const roofLength = length + ROOF.overhang * 2
  for (const side of [-1, 1]) {
    // 從屋脊往下沿著斜面走（dx, dy），屋頂板往外凸出（nx, ny）
    const dx = side * Math.cos(angle)
    const dy = -Math.sin(angle)
    const nx = side * Math.sin(angle)
    const ny = Math.cos(angle)
    const cx = dx * (slope / 2)
    const cy = baseY + rise + dy * (slope / 2)
    builder.solid(new THREE.BoxGeometry(slope, ROOF.thickness, roofLength), roofColor, {
      x: cx + (nx * ROOF.thickness) / 2,
      y: cy + (ny * ROOF.thickness) / 2,
      rz: -side * angle,
    })
    builder.solid(new THREE.BoxGeometry(slope, ROOF.snow, roofLength), styleConfig.snowColor, {
      x: cx + nx * (ROOF.thickness + ROOF.snow / 2),
      y: cy + ny * (ROOF.thickness + ROOF.snow / 2),
      rz: -side * angle,
    })
  }
  for (const end of [-1, 1]) {
    builder.solid(gableGeometry(span, rise), gableColor, { y: baseY, z: end > 0 ? length / 2 - GABLE_DEPTH : -length / 2 })
  }
}

// 三角形（底邊寬 span、高 rise），往 +Z 擠出 GABLE_DEPTH
function gableGeometry(span, rise, depth = GABLE_DEPTH) {
  const shape = new THREE.Shape()
  shape.moveTo(-span / 2, 0)
  shape.lineTo(span / 2, 0)
  shape.lineTo(0, rise)
  shape.closePath()
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
}

// 窗戶：窗框＋夜晚會亮的玻璃（貼在 z 那面牆上）
function addWindow(builder, { x, y, width, height }, z, frameColor) {
  builder.solid(new THREE.BoxGeometry(width + FRAME, height + FRAME, FRAME_DEPTH), frameColor, { x, y, z: z + FRAME_DEPTH / 2 })
  builder.window(new THREE.PlaneGeometry(width, height), { x, y, z: z + FRAME_DEPTH + GLASS_LIFT })
}

// 門：門框＋門板（at 是門底部中間、牆面）
function addDoor(builder, { width, height }, at, doorColor, frameColor) {
  builder.solid(new THREE.BoxGeometry(width + FRAME, height + FRAME / 2, FRAME_DEPTH), frameColor, { x: at.x, y: (height + FRAME / 2) / 2, z: at.z + FRAME_DEPTH / 2 })
  builder.solid(new THREE.BoxGeometry(width, height, FRAME_DEPTH), doorColor, { x: at.x, y: height / 2, z: at.z + FRAME_DEPTH + GLASS_LIFT })
}

// 花圈＋紅色蝴蝶結
function addWreath(builder, x, y, z) {
  builder.solid(new THREE.TorusGeometry(WREATH.radius, WREATH.tube, WREATH.segments / 2, WREATH.segments), styleConfig.town.garland, { x, y, z: z + WREATH.tube })
  builder.solid(new THREE.SphereGeometry(BOW, WREATH.segments / 2, WREATH.segments / 4), styleConfig.town.red, { x, y: y - WREATH.radius, z: z + WREATH.tube * 2 })
}

/** 滑雪場的山腳小木屋：石頭基座、木牆、陡峭的 A 字形屋頂（山牆有三角窗）、招牌、門口的滑雪板架 */
export function addSkiLodge(builder, { width: W, depth: D, height: H, roofHeight }, signText) {
  const c = styleConfig.outer
  const front = D / 2
  builder.solid(new THREE.BoxGeometry(W + BASE.proud * 2, BASE.height, D + BASE.proud * 2), c.stone, { y: BASE.height / 2 })
  builder.solid(new THREE.BoxGeometry(W, H, D), c.lodge, { y: H / 2 })
  addGableRoof(builder, { span: W, length: D, rise: roofHeight, baseY: H, roofColor: c.darkWood, gableColor: c.lodge })
  // 山牆的大三角窗（夜晚會亮）
  const g = LODGE.gableWindow
  builder.window(gableGeometry(W * g, roofHeight * g, GLASS_LIFT), { y: H + roofHeight * (1 - g) * CENTROID, z: front + GLASS_LIFT }) // 和山牆的重心對齊

  addDoor(builder, LODGE.door, { x: 0, z: front }, c.darkWood, c.lodgeTrim)
  addWreath(builder, 0, LODGE.door.height * WREATH.onDoor, front + FRAME_DEPTH + GLASS_LIFT)
  for (const side of [-1, 1]) addWindow(builder, { ...LODGE.windows, x: side * LODGE.windows.x }, front, c.lodgeTrim)
  builder.sign(signText, LODGE.sign, { y: LODGE.sign.y, z: front })

  const ch = LODGE.chimney
  const chimneyTop = H + roofHeight * (1 - Math.abs(ch.x) / (W / 2)) + ch.above // 從牆頂穿過屋頂
  builder.solid(new THREE.BoxGeometry(ch.size, chimneyTop - H, ch.size), c.stone, { x: ch.x, y: (H + chimneyTop) / 2, z: ch.z })

  // 屋簷到屋脊的燈串（前面兩條斜邊）
  const eave = { y: H, z: front + ROOF.overhang }
  addBulbString(builder, { x: -W / 2, ...eave }, { x: 0, y: H + roofHeight, z: eave.z }, BULB_SAG)
  addBulbString(builder, { x: W / 2, ...eave }, { x: 0, y: H + roofHeight, z: eave.z }, BULB_SAG)

  // 滑雪板架：兩根柱子＋橫桿，滑雪板斜靠在上面
  const r = LODGE.rack
  const rackZ = front + r.out
  for (const side of [-1, 1]) builder.solid(new THREE.BoxGeometry(FRAME_DEPTH, r.height, FRAME_DEPTH), c.darkWood, { x: r.x + (side * r.width) / 2, y: r.height / 2, z: rackZ })
  builder.solid(new THREE.BoxGeometry(r.width, FRAME_DEPTH, FRAME_DEPTH), c.darkWood, { x: r.x, y: r.height, z: rackZ })
  const skiColors = c.skier.jacket
  const slot = r.width / r.pairs
  for (let i = 0; i < r.pairs; i++) {
    const x = r.x - r.width / 2 + slot * i + slot / 2
    for (const offset of [-1, 1]) {
      builder.solid(new THREE.BoxGeometry(r.skiWidth, r.skiLength, FRAME_DEPTH / 2), skiColors[i % skiColors.length], {
        x: x + offset * r.skiWidth * r.skiGap,
        y: r.skiLength / 2,
        z: rackZ + FRAME_DEPTH,
        rx: -r.lean,
      })
    }
  }
  return [{ type: 'box', x: 0, z: 0, halfWidth: W / 2 + BASE.proud, halfDepth: D / 2 + BASE.proud }]
}

/** 湖邊的原木小屋：原木牆（牆角交錯）、積雪的斜屋頂、石頭煙囪、門廊、柴堆、門口的燈 */
export function addLogCabin(builder, { width: W, depth: D, height: H, roofHeight }) {
  const c = styleConfig.outer
  const k = CABIN
  const r = H / (k.logs * 2) // 原木半徑
  // 牆裡面先放一個實心的盒子，原木之間才不會透光
  builder.solid(new THREE.BoxGeometry(W - r, H, D - r), shade(c.logs, INNER_SHADE), { y: H / 2 })
  for (let i = 0; i < k.logs; i++) {
    const y = r + i * r * 2
    for (const side of [-1, 1]) {
      // 前後牆的原木沿 X，左右牆的沿 Z（高度錯開半根，看起來是交錯疊起來的）
      builder.solid(new THREE.CylinderGeometry(r, r, W + k.overlap * 2, k.logSides), c.logs, { y, z: (side * D) / 2, rz: Math.PI / 2 })
      builder.solid(new THREE.CylinderGeometry(r, r, D + k.overlap * 2, k.logSides), c.logs, { x: (side * W) / 2, y: y + r, rx: Math.PI / 2 })
    }
  }
  builder.begin({ ry: Math.PI / 2 }) // 屋脊和正面平行（沿 X）
  addGableRoof(builder, { span: D, length: W, rise: roofHeight, baseY: H + r, roofColor: c.darkWood, gableColor: c.logs })
  builder.end()
  const ch = k.chimney
  const chimneyTop = H + r + roofHeight * ch.rise
  builder.solid(new THREE.BoxGeometry(ch.size, chimneyTop, ch.size), c.stone, { x: ch.x, y: chimneyTop / 2, z: -D / 2 - ch.size / 2 })

  const front = D / 2 + r
  addDoor(builder, k.door, { x: 0, z: front }, c.darkWood, c.logEnds)
  addWreath(builder, 0, k.door.height * WREATH.onDoor, front + FRAME_DEPTH + GLASS_LIFT)
  for (const side of [-1, 1]) {
    const w = { ...k.windows, x: side * k.windows.x }
    addWindow(builder, w, front, c.logEnds)
    for (const s of [-1, 1]) {
      builder.solid(new THREE.BoxGeometry(w.width * k.shutter, w.height + FRAME, FRAME_DEPTH), styleConfig.town.red, {
        x: w.x + s * (w.width / 2 + (w.width * k.shutter) / 2 + FRAME / 2),
        y: w.y,
        z: front + FRAME_DEPTH / 2,
      })
    }
  }

  // 門廊：木板平台（走得上去）、兩根柱子
  const p = k.porch
  const porchZ = front + p.depth / 2
  builder.solid(new THREE.BoxGeometry(W, p.height, p.depth), c.wood, { y: p.height / 2, z: porchZ })
  for (const side of [-1, 1]) {
    builder.solid(new THREE.BoxGeometry(p.post, H, p.post), c.wood, { x: (side * (W - p.post)) / 2, y: H / 2, z: front + p.depth - p.post / 2 })
  }
  builder.solid(new THREE.BoxGeometry(W, p.post, p.post), c.wood, { y: H, z: front + p.depth - p.post / 2 })

  // 柴堆
  const f = k.firewood
  f.logs.forEach((count, row) => {
    for (let i = 0; i < count; i++) {
      builder.solid(new THREE.CylinderGeometry(f.radius, f.radius, f.length, k.logSides), c.firewood, {
        x: f.x,
        y: f.radius + row * f.radius * f.rowStep,
        z: front + f.radius * 2 * (i - (count - 1) / 2) + p.depth / 2,
        rz: Math.PI / 2,
        ry: Math.PI / 2,
      })
    }
  })

  // 門口的燈（夜晚會亮）
  const l = k.lantern
  builder.lamp(new THREE.BoxGeometry(l.size, l.size * l.tall, l.size), { x: l.x, y: l.y, z: front + l.size })
  builder.halo(l.x, l.y, front + l.size, l.halo)
  addBulbString(builder, { x: -W / 2, y: H, z: front + p.depth }, { x: W / 2, y: H, z: front + p.depth }, BULB_SAG)

  return {
    colliders: [
      { type: 'box', x: 0, z: 0, halfWidth: W / 2 + k.overlap, halfDepth: D / 2 + r },
      { type: 'box', x: ch.x, z: -D / 2 - ch.size / 2, halfWidth: ch.size / 2, halfDepth: ch.size / 2 },
    ],
    floors: [{ type: 'box', x: 0, z: porchZ, halfWidth: W / 2, halfDepth: p.depth / 2, rotation: 0, heightBack: p.height, heightFront: p.height }],
  }
}

/** 農場的紅色穀倉：紅牆白邊、雙開大門（白色 X 木條）、山牆的乾草門和花圈、招牌 */
export function addBarn(builder, { width: W, depth: D, height: H, roofHeight }, signText) {
  const c = styleConfig.outer
  const b = BARN
  const front = D / 2
  builder.solid(new THREE.BoxGeometry(W, H, D), c.barn, { y: H / 2 })
  addGableRoof(builder, { span: W, length: D, rise: roofHeight, baseY: H, roofColor: c.barnRoof, gableColor: c.barn })
  // 牆角的白色木條
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      builder.solid(new THREE.BoxGeometry(b.trim, H, b.trim), c.barnTrim, { x: (x * W) / 2, y: H / 2, z: (z * D) / 2 })
    }
  }
  // 大門：兩扇，每扇有白邊和 X 交叉的木條
  const d = b.door
  const leaf = d.width / 2
  for (const side of [-1, 1]) {
    const x = (side * leaf) / 2
    const z = front + FRAME_DEPTH / 2
    builder.solid(new THREE.BoxGeometry(leaf, d.height, FRAME_DEPTH), shade(c.barn, DOOR_SHADE), { x, y: d.height / 2, z })
    const diagonal = Math.hypot(leaf, d.height)
    const tilt = Math.atan2(leaf, d.height)
    for (const s of [-1, 1]) {
      builder.solid(new THREE.BoxGeometry(b.brace, diagonal - b.brace, FRAME_DEPTH), c.barnTrim, { x, y: d.height / 2, z: z + FRAME_DEPTH / 2, rz: s * tilt })
    }
  }
  builder.solid(new THREE.BoxGeometry(d.width + b.brace * 2, b.brace, FRAME_DEPTH * 2), c.barnTrim, { y: d.height, z: front + FRAME_DEPTH })
  // 乾草門（夜晚會亮）、花圈、招牌
  addWindow(builder, { x: 0, y: b.loft.y, width: b.loft.width, height: b.loft.height }, front, c.barnTrim)
  addWreath(builder, 0, b.loft.y + b.loft.height / 2 + WREATH.radius * b.loft.wreathLift, front + FRAME_DEPTH)
  builder.sign(signText, b.sign, { y: b.sign.y, z: front })
  const eave = { y: H, z: front + ROOF.overhang }
  addBulbString(builder, { x: -W / 2, ...eave }, { x: 0, y: H + roofHeight, z: eave.z }, BULB_SAG)
  addBulbString(builder, { x: W / 2, ...eave }, { x: 0, y: H + roofHeight, z: eave.z }, BULB_SAG)
  return [{ type: 'box', x: 0, z: 0, halfWidth: W / 2 + b.trim, halfDepth: D / 2 + b.trim }]
}

/** 港口的港務所：藍色木牆白邊、斜屋頂、招牌（港口的名字）、窗戶、救生圈、花圈 */
export function addHarborOffice(builder, { width: W, depth: D, height: H, roofHeight }, signText) {
  const c = styleConfig.outer
  const o = OFFICE
  const front = D / 2
  builder.solid(new THREE.BoxGeometry(W, H, D), c.office, { y: H / 2 })
  builder.begin({ ry: Math.PI / 2 }) // 屋脊和正面平行
  addGableRoof(builder, { span: D, length: W, rise: roofHeight, baseY: H, roofColor: c.officeRoof, gableColor: c.office })
  builder.end()
  addDoor(builder, o.door, { x: o.door.x, z: front }, c.officeRoof, c.officeTrim)
  addWreath(builder, o.door.x, o.door.height * WREATH.onDoor, front + FRAME_DEPTH + GLASS_LIFT)
  for (const w of o.windows) addWindow(builder, w, front, c.officeTrim)
  builder.sign(signText, o.sign, { y: o.sign.y, z: front })
  const ring = o.lifeRing
  const lifeRing = new THREE.TorusGeometry(ring.radius, ring.tube, ring.segments / 2, ring.segments)
  builder.solid(lifeRing, styleConfig.town.red, { x: ring.x, y: ring.y, z: front + ring.tube })
  addBulbString(builder, { x: -W / 2, y: H, z: front + ROOF.overhang }, { x: W / 2, y: H, z: front + ROOF.overhang }, BULB_SAG)
  return [{ type: 'box', x: 0, z: 0, halfWidth: W / 2, halfDepth: D / 2 }]
}
