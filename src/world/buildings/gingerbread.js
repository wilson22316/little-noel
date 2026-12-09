// 超巨大薑餅屋 The Great Gingerbread House 的外觀：薑餅色的牆、白色糖霜屋頂（屋簷和山牆邊往下滴）、屋頂鋪粉彩糖片、屋脊一排軟糖
// 正面：巧克力雙開門和糖霜拱框、拱形糖霜窗、薄荷糖圓片、招牌，山牆上一個大薑餅人、山牆燈串
// 門口的拐杖糖、大棒棒糖、軟糖矮樹叢在 addGingerbreadYard()（進屋後從窗戶、門口還看得到，所以和外殼分開）
// 室內在 src/world/interiors/gingerbread.js；之後可整個換成 Blender 模型（roadmap 階段 6）
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { styleConfig } from '../../config/style.js'
import { townConfig } from '../../config/town.js'
import { worldConfig } from '../../config/world.js'
import { createRandom } from '../noise.js'
import { addBulbString, paintStripes, shade } from './kit.js'

const HALF = 0.5
const ROUND_SEGMENTS = 3
const ROUNDING = 0.4
const ICING_BAND = { height: 0.3, proud: 0.1 } // 牆腳、牆頂的糖霜帶
const CORNER_ICING = { radius: 0.16, sides: 8 } // 四個牆角的糖霜線
const ROOF = { thickness: 0.5, overhang: 0.8 } // 糖霜屋頂板
const TILE = { radius: 0.4, thickness: 0.1, sides: 8, spacing: 0.95, ridgeMargin: 0.6 } // 屋頂的粉彩糖片（隔排錯開半格；離屋脊 ridgeMargin 以內留給屋脊的糖霜）
const TILE_SEED = 13
const DRIP = { spacing: 0.75, radius: 0.17, minLength: 0.3, maxLength: 0.9, capSegments: 2, sides: 8 } // 屋簷和山牆邊往下滴的糖霜
const DRIP_SEED = 11
const RIDGE = { radius: 0.4, sides: 12 } // 屋脊的圓條糖霜（要夠粗，才蓋得住兩片屋頂板在屋脊的接縫）
const RIDGE_GUMDROP = { spacing: 1.4, radius: 0.5, squash: 0.9, segments: 12 } // 屋脊的軟糖
const DOOR_ARCH = { frame: 0.3, segments: 20, tubeSides: 8 } // 門的糖霜框和上面的半圓拱
const DOORWAY_LIFT = 0.01 // 門打開時看到的門洞（浮在牆前面一點點）
const WINDOW = { frame: 0.22, depth: 0.12, muntin: 0.08, segments: 16, glassLift: 0.02, sill: 0.18 } // 窗的糖霜框、拱、十字窗格、窗台
const PEPPERMINT = { radius: 0.75, thickness: 0.15, slices: 8, segments: 32, out: 0.08, x: 8.6, y: 5.7 } // 正面的薄荷糖圓片（左右各一）
const SIGN = { y: 6.45, width: 10, height: 1.25 }
const BULB_OUT = 0.2 // 山牆燈串離屋頂多遠
const DOOR_ICING = { inset: 0.12, line: 0.05, lift: 0.01 } // 門板上的糖霜框（離門板邊多遠、線寬）
const COOKIE_SHADE = 0.8 // 薑餅人比牆暗一點，才不會和牆混在一起
const COOKIE_OUT = 0.1 // 山牆上的薑餅人離牆多遠

// 薑餅人（高度 1 時的大小；原點在中間、面向 +Z）：頭、身體、手腳（angle：離垂直往下的角度）、糖霜眼睛、微笑、軟糖鈕扣
const COOKIE = {
  thickness: 0.09,
  head: { r: 0.17, y: 0.31 },
  body: { r: 0.2, y: -0.02, sy: 1.15 },
  arm: { r: 0.075, length: 0.36, x: 0.25, y: 0.09, angle: 1.2 },
  leg: { r: 0.085, length: 0.38, x: 0.12, y: -0.31, angle: 0.3 },
  eye: { r: 0.022, x: 0.055, y: 0.35 },
  smile: { r: 0.07, tube: 0.012, y: 0.31, arc: 2.2, sides: 6, segments: 12 },
  buttons: { r: 0.03, ys: [0.08, -0.03, -0.14] },
  segments: 16,
  eyeSegments: 8,
}
const COOKIE_SPAN = 1.05 // 上面這組大小的薑餅人從頭頂到腳底多高（用來換算成指定的高度）

// 院子
const CANE = { sides: 16, heightSegments: 24, stripePitch: 1.1, hook: 0.7, hookSegments: 24, hookStripe: 0.35 } // 拐杖糖：條紋繞一圈的高度、彎鉤半徑
const LOLLIPOP = { stick: 0.12, stickSides: 8, thickness: 0.4, slices: 8, segments: 32 }
const BUSH = [
  { x: 0, z: 0, size: 1 },
  { x: 0.55, z: 0.2, size: 0.7 },
  { x: -0.5, z: 0.25, size: 0.65 },
] // 一叢軟糖矮樹（3 顆圓頂；size 佔 radius 的比例）
const BUSH_SQUASH = 0.9
const BUSH_SEGMENTS = 12
const BUSH_COLLIDER = 1.3 // 碰撞半徑佔 radius 的比例

/**
 * 把薑餅屋的零件加進 builder；回傳自己座標系的碰撞物
 * @param {object} [options]
 * @param {boolean} [options.door] false：不做大門（改用 door.js 會開的門板），門的位置放一片門洞
 */
export function addGingerbreadHouse(builder, place, { door = true } = {}) {
  const s = townConfig.gingerbread
  const DOOR = s.door
  const colors = styleConfig.town
  const { width: W, depth: D, height: H, roofHeight: R } = s
  const front = D / 2

  // 牆、牆腳和牆頂的糖霜帶、牆角的糖霜線、山牆
  builder.solid(new RoundedBoxGeometry(W, H, D, ROUND_SEGMENTS, ROUNDING), colors.gingerbread, { y: H / 2 })
  for (const y of [ICING_BAND.height / 2, H - ICING_BAND.height / 2]) {
    builder.solid(new THREE.BoxGeometry(W + ICING_BAND.proud * 2, ICING_BAND.height, D + ICING_BAND.proud * 2), colors.icing, { y })
  }
  const cornerInset = ROUNDING * (1 - Math.SQRT1_2) // 圓角 45° 那一點離直角多遠
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      builder.solid(new THREE.CapsuleGeometry(CORNER_ICING.radius, H, 2, CORNER_ICING.sides), colors.icing, {
        x: sx * (W / 2 - cornerInset),
        y: H / 2,
        z: sz * (D / 2 - cornerInset),
      })
    }
  }
  const gable = new THREE.Shape()
  gable.moveTo(-W / 2, 0)
  gable.lineTo(W / 2, 0)
  gable.lineTo(0, R)
  gable.closePath()
  builder.solid(new THREE.ExtrudeGeometry(gable, { depth: D, bevelEnabled: false }), colors.gingerbread, { y: H, z: -D / 2 })

  addRoof(builder, s)

  // 大門：糖霜框、上面的半圓拱（巧克力）
  if (door) builder.solid(new THREE.BoxGeometry(DOOR.width, DOOR.height, DOOR.depth), colors.chocolate, { y: DOOR.height / 2, z: front })
  // 門洞要在牆腳糖霜帶前面，門打開時糖霜帶才不會橫過門洞；關門時門板會把它蓋住
  else builder.window(new THREE.PlaneGeometry(DOOR.width, DOOR.height), { y: DOOR.height / 2, z: front + ICING_BAND.proud + DOORWAY_LIFT })
  const arch = DOOR.width / 2
  builder.solid(new THREE.CircleGeometry(arch, DOOR_ARCH.segments, 0, Math.PI), colors.chocolate, { y: DOOR.height, z: front + DOORWAY_LIFT })
  for (const side of [-1, 1]) {
    builder.solid(new THREE.BoxGeometry(DOOR_ARCH.frame, DOOR.height, DOOR_ARCH.frame), colors.icing, {
      x: side * (arch + DOOR_ARCH.frame / 2),
      y: DOOR.height / 2,
      z: front,
    })
  }
  builder.solid(
    new THREE.TorusGeometry(arch + DOOR_ARCH.frame / 2, DOOR_ARCH.frame / 2, DOOR_ARCH.tubeSides, DOOR_ARCH.segments, Math.PI),
    colors.icing,
    { y: DOOR.height, z: front },
  )

  // 門兩邊的拱形窗
  for (const w of gingerbreadWindows()) addArchedWindow(builder, w, front)

  // 薄荷糖圓片、招牌
  for (const side of [-1, 1]) {
    addPeppermint(builder, PEPPERMINT, { x: side * PEPPERMINT.x, y: PEPPERMINT.y, z: front + PEPPERMINT.out, rx: Math.PI / 2 })
  }
  builder.sign(place.name, { width: SIGN.width, height: SIGN.height }, { y: SIGN.y, z: front })

  // 山牆上的大薑餅人
  addGingerbreadMan(builder, s.cookieMan.height, { y: H + R * s.cookieMan.lift, z: front + COOKIE_OUT })

  // 山牆兩條斜邊的燈串
  const eaveY = H + BULB_OUT
  const ridgeY = H + R + BULB_OUT
  const bulbZ = front + ROOF.overhang + BULB_OUT
  addBulbString(builder, { x: -W / 2 - ROOF.overhang, y: eaveY, z: bulbZ }, { x: 0, y: ridgeY, z: bulbZ })
  addBulbString(builder, { x: 0, y: ridgeY, z: bulbZ }, { x: W / 2 + ROOF.overhang, y: eaveY, z: bulbZ })

  return [{ type: 'box', x: 0, z: 0, halfWidth: W / 2, halfDepth: D / 2 }]
}

/** 正面兩扇窗的位置與大小（自己座標系；y 是長方形部分的中心高度），室內的窗戶也用這組 */
export function gingerbreadWindows() {
  const w = townConfig.gingerbread.windows
  return [-1, 1].map((side) => ({ x: side * w.x, y: w.y, width: w.width, height: w.height }))
}

/** 薑餅屋巧克力雙開門的門板裝飾（door.js 的 decorate）：外面一圈糖霜框 */
export function decorateGingerbreadDoor(builder, leaf) {
  const d = DOOR_ICING
  const color = styleConfig.town.icing
  const w = leaf.width - d.inset * 2
  const h = leaf.height - d.inset * 2
  const z = leaf.depth + d.lift
  for (const side of [-1, 1]) {
    builder.solid(new THREE.BoxGeometry(w, d.line, d.line), color, { y: leaf.height / 2 + (side * h) / 2, z })
    builder.solid(new THREE.BoxGeometry(d.line, h, d.line), color, { x: (side * w) / 2, y: leaf.height / 2, z })
  }
}

/**
 * 薑餅人：手腳張開的餅乾，有糖霜眼睛、微笑和軟糖鈕扣；原點在中間、面向 +Z
 * @param {number} height 從頭頂到腳底多高（公尺）
 * @param {object} at 位置與旋轉（builder 目前的座標系）
 */
export function addGingerbreadMan(builder, height, at) {
  const c = COOKIE
  const colors = styleConfig.town
  const cookie = shade(colors.gingerbread, COOKIE_SHADE)
  const k = height / COOKIE_SPAN
  const disc = (r) => new THREE.CylinderGeometry(r * k, r * k, c.thickness * k, c.segments)
  builder.begin(at)
  builder.solid(disc(c.head.r), cookie, { y: c.head.y * k, rx: Math.PI / 2 })
  builder.solid(disc(c.body.r), cookie, { y: c.body.y * k, rx: Math.PI / 2, sx: 1, sz: c.body.sy }) // 圓柱轉 90° 後，sz 是上下
  for (const side of [-1, 1]) {
    for (const limb of [c.arm, c.leg]) {
      builder.solid(new THREE.CapsuleGeometry(limb.r * k, (limb.length - limb.r * 2) * k, 2, c.segments / 2), cookie, {
        x: side * limb.x * k,
        y: limb.y * k,
        rz: side * limb.angle,
        sz: c.thickness / (limb.r * 2), // 壓扁成餅乾的厚度
      })
    }
    builder.solid(new THREE.SphereGeometry(c.eye.r * k, c.eyeSegments, c.eyeSegments / 2), colors.icing, {
      x: side * c.eye.x * k,
      y: c.eye.y * k,
      z: (c.thickness / 2) * k,
    })
  }
  builder.solid(new THREE.TorusGeometry(c.smile.r * k, c.smile.tube * k, c.smile.sides, c.smile.segments, c.smile.arc), colors.icing, {
    y: c.smile.y * k,
    z: (c.thickness / 2) * k,
    rz: -Math.PI / 2 - c.smile.arc / 2, // 弧的中間朝下
  })
  c.buttons.ys.forEach((y, i) => {
    builder.solid(new THREE.SphereGeometry(c.buttons.r * k, c.eyeSegments, c.eyeSegments / 2), colors.gumdrops[i % colors.gumdrops.length], {
      y: y * k,
      z: (c.thickness / 2) * k,
    })
  })
  builder.end()
}

/**
 * 薄荷糖圓片：扇形條紋（預設紅白）；原點在中間，圓面朝 ±Y（要立起來就給 rx）
 * @param {{ radius: number, thickness: number, slices: number, segments: number }} p
 * @param {string[]} [stripes] 條紋輪流用的顏色
 */
export function addPeppermint(builder, p, at, stripes = styleConfig.town.candyStripes) {
  const candy = paintStripes(
    new THREE.CylinderGeometry(p.radius, p.radius, p.thickness, p.segments),
    stripes,
    (x, y, z) => ((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * p.slices,
  )
  builder.solid(candy, null, at)
}

/**
 * 拐杖糖：螺旋條紋的柱子＋頂端的彎鉤；原點在柱子底部，彎鉤往 -X 彎（要換方向就給 ry）
 * @param {{ height: number, radius: number, hook: number }} cane hook：彎鉤的半徑
 */
export function addCandyCane(builder, { height, radius, hook }, at) {
  const stripes = styleConfig.town.candyStripes
  builder.begin(at)
  const pole = paintStripes(
    new THREE.CylinderGeometry(radius, radius, height, CANE.sides, CANE.heightSegments),
    stripes,
    (x, y, z) => (y / CANE.stripePitch + Math.atan2(z, x) / (Math.PI * 2)) * stripes.length,
  )
  builder.solid(pole, null, { y: height / 2 })
  // 半圈的圓環：起點（局部 +X 端）接在柱子頂端，往 -X 彎下來
  const bend = paintStripes(new THREE.TorusGeometry(hook, radius, CANE.sides, CANE.hookSegments, Math.PI), stripes, (x, y) => Math.atan2(y, x) / CANE.hookStripe)
  builder.solid(bend, null, { x: -hook, y: height })
  builder.end()
}

/**
 * 門口的拐杖糖、大棒棒糖、軟糖矮樹叢（和外殼分開：進屋後還看得到）；回傳自己座標系的碰撞物
 */
export function addGingerbreadYard(builder) {
  const s = townConfig.gingerbread
  const colors = styleConfig.town
  const front = s.depth / 2
  const colliders = []

  // 門口兩根拐杖糖，彎鉤往外（右邊那根轉 180°）
  const cane = s.cane
  const caneZ = front + cane.out
  for (const side of [-1, 1]) {
    const x = side * cane.x
    addCandyCane(builder, { height: cane.height, radius: cane.radius, hook: CANE.hook }, { x, z: caneZ, ry: side > 0 ? Math.PI : 0 })
    colliders.push({ type: 'circle', x, z: caneZ, r: cane.radius })
  }

  // 兩支大棒棒糖（風車條紋，面向前面）
  const l = s.lollipop
  const stickHeight = l.height - l.radius
  for (const side of [-1, 1]) {
    const x = side * l.x
    const z = front + l.out
    builder.solid(new THREE.CylinderGeometry(LOLLIPOP.stick, LOLLIPOP.stick, stickHeight, LOLLIPOP.stickSides), colors.icing, {
      x,
      y: stickHeight / 2,
      z,
    })
    addPeppermint(builder, { radius: l.radius, thickness: LOLLIPOP.thickness, slices: LOLLIPOP.slices, segments: LOLLIPOP.segments }, {
      x,
      y: stickHeight,
      z,
      rx: Math.PI / 2,
    })
    colliders.push({ type: 'circle', x, z, r: LOLLIPOP.stick })
  }

  // 牆腳的軟糖矮樹叢（每叢 3 顆圓頂）
  const g = s.gumdrops
  let n = 0
  for (const gx of g.xs) {
    for (const side of [-1, 1]) {
      const x = side * gx
      const z = front + g.out
      for (const drop of BUSH) {
        const r = g.radius * drop.size
        builder.solid(new THREE.SphereGeometry(r, BUSH_SEGMENTS, BUSH_SEGMENTS / 2, 0, Math.PI * 2, 0, Math.PI / 2), colors.gumdrops[n % colors.gumdrops.length], {
          x: x + drop.x * side,
          z: z + drop.z,
          sy: BUSH_SQUASH,
        })
        n++
      }
      colliders.push({ type: 'circle', x, z, r: g.radius * BUSH_COLLIDER })
    }
  }
  return colliders
}

// 屋頂：左右兩片糖霜板（從屋脊往下，屋簷多伸出 overhang），上面鋪粉彩糖片；屋簷和正面山牆的邊往下滴糖霜
// 屋脊是一條圓的糖霜（蓋住兩片板子在屋脊的接縫），上面一排軟糖
function addRoof(builder, s) {
  const colors = styleConfig.town
  const { width: W, depth: D, height: H, roofHeight: R } = s
  const slope = Math.atan2(R, W / 2)
  const slabLength = Math.hypot(W / 2, R) + ROOF.overhang
  const roofDepth = D + ROOF.overhang * 2
  const tileRandom = createRandom(worldConfig.seed + TILE_SEED)
  const dripRandom = createRandom(worldConfig.seed + DRIP_SEED)
  const dripLength = () => DRIP.minLength + dripRandom() * (DRIP.maxLength - DRIP.minLength)
  const addDrip = (x, y, z) => {
    const length = dripLength()
    builder.solid(new THREE.CapsuleGeometry(DRIP.radius, length, DRIP.capSegments, DRIP.sides), colors.icing, { x, y: y - length / 2, z })
  }

  for (const side of [-1, 1]) {
    // 板子的中心：從屋脊沿著斜面往下半個板長，再往外推半個厚度
    const rz = -side * slope
    const cx = side * ((Math.cos(slope) * slabLength) / 2 + (Math.sin(slope) * ROOF.thickness) / 2)
    const cy = H + R - (Math.sin(slope) * slabLength) / 2 + (Math.cos(slope) * ROOF.thickness) / 2
    // 屋頂板自己的座標 → 建築座標（繞 z 轉 rz）；板子的 +X 端：右邊那片是屋簷、左邊那片是屋脊
    const toBuilding = (lx, ly) => ({ x: cx + lx * Math.cos(rz) - ly * Math.sin(rz), y: cy + lx * Math.sin(rz) + ly * Math.cos(rz) })
    const fromRidge = (lx) => side * lx + slabLength / 2 // 離屋脊多遠（沿著斜面）
    builder.solid(new THREE.BoxGeometry(slabLength, ROOF.thickness, roofDepth), colors.icing, { x: cx, y: cy, rz })

    // 糖片：一排一排鋪在屋頂板上面，隔排錯開半格；屋脊附近不鋪
    builder.begin({ x: cx, y: cy, rz })
    const columns = Math.floor(slabLength / TILE.spacing)
    const rows = Math.floor(roofDepth / TILE.spacing)
    for (let j = 0; j < rows; j++) {
      const z = (j + HALF - rows / 2) * TILE.spacing
      for (let i = 0; i < columns; i++) {
        const x = (i + HALF - columns / 2 + (j % 2) * HALF) * TILE.spacing
        if (Math.abs(x) > slabLength / 2 - TILE.radius || fromRidge(x) < TILE.ridgeMargin) continue
        const color = colors.candyTiles[Math.floor(tileRandom() * colors.candyTiles.length)]
        builder.solid(new THREE.CylinderGeometry(TILE.radius, TILE.radius, TILE.thickness, TILE.sides), color, {
          x,
          y: ROOF.thickness / 2 + TILE.thickness / 2,
          z,
        })
      }
    }
    builder.end()

    // 屋簷（長邊）往下滴的糖霜
    const eave = toBuilding(side * (slabLength / 2 - DRIP.radius), -ROOF.thickness / 2)
    const eaveCount = Math.floor(roofDepth / DRIP.spacing)
    for (let i = 0; i < eaveCount; i++) addDrip(eave.x, eave.y, (i + HALF - eaveCount / 2) * DRIP.spacing)
    // 正面山牆那條斜邊往下滴的糖霜（屋脊那段被屋脊的糖霜蓋住，不用滴）
    const edgeCount = Math.floor(slabLength / DRIP.spacing)
    for (let i = 0; i < edgeCount; i++) {
      const lx = (i + HALF - edgeCount / 2) * DRIP.spacing
      if (fromRidge(lx) < RIDGE.radius) continue
      const p = toBuilding(lx, -ROOF.thickness / 2)
      addDrip(p.x, p.y, roofDepth / 2 - DRIP.radius)
    }
  }

  // 屋脊的糖霜和上面一排軟糖（軟糖的底部埋進糖霜一半的半徑）
  const ridgeY = H + R + (Math.cos(slope) * ROOF.thickness) / 2
  builder.solid(new THREE.CylinderGeometry(RIDGE.radius, RIDGE.radius, roofDepth, RIDGE.sides), colors.icing, { y: ridgeY, rx: Math.PI / 2 })
  const count = Math.floor(roofDepth / RIDGE_GUMDROP.spacing)
  for (let i = 0; i < count; i++) {
    const r = RIDGE_GUMDROP.radius
    builder.solid(
      new THREE.SphereGeometry(r, RIDGE_GUMDROP.segments, RIDGE_GUMDROP.segments / 2, 0, Math.PI * 2, 0, Math.PI / 2),
      colors.gumdrops[i % colors.gumdrops.length],
      { y: ridgeY + RIDGE.radius * HALF, z: (i + HALF - count / 2) * RIDGE_GUMDROP.spacing, sy: RIDGE_GUMDROP.squash },
    )
  }
}

// 拱形窗：長方形加上半圓拱的玻璃（夜晚亮燈）、糖霜框、十字窗格、窗台
function addArchedWindow(builder, w, front) {
  const colors = styleConfig.town
  const f = WINDOW
  const z = front + f.depth / 2
  const glassZ = front + f.depth + f.glassLift
  const top = w.y + w.height / 2
  const arch = w.width / 2
  builder.window(new THREE.PlaneGeometry(w.width, w.height), { x: w.x, y: w.y, z: glassZ })
  builder.window(new THREE.CircleGeometry(arch, f.segments, 0, Math.PI), { x: w.x, y: top, z: glassZ })
  for (const side of [-1, 1]) {
    builder.solid(new THREE.BoxGeometry(f.frame, w.height, f.depth), colors.icing, { x: w.x + side * (arch + f.frame / 2), y: w.y, z })
  }
  builder.solid(new THREE.TorusGeometry(arch + f.frame / 2, f.frame / 2, DOOR_ARCH.tubeSides, f.segments, Math.PI), colors.icing, {
    x: w.x,
    y: top,
    z,
  })
  builder.solid(new THREE.BoxGeometry(w.width + f.frame * 2, f.sill, f.depth * 2), colors.icing, {
    x: w.x,
    y: w.y - w.height / 2 - f.sill / 2,
    z: front + f.depth,
  })
  // 十字窗格（拱的部分只有直的那條）
  builder.solid(new THREE.BoxGeometry(f.muntin, w.height + arch, f.muntin), colors.icing, { x: w.x, y: w.y + arch / 2, z: glassZ })
  builder.solid(new THREE.BoxGeometry(w.width, f.muntin, f.muntin), colors.icing, { x: w.x, y: w.y, z: glassZ })
}
