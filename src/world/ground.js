// 地面高度：市區是平地、外圈有起伏的小丘、海邊往下斜到海面以下
// 外圈區域（spec 2.2，階段 4）：區域的空地和支路是平地；滑雪場隆起一座雪山（走得上去）；湖邊小屋的湖面凹下去、結冰
// 角色走路、放樹、放建築都用這個函式取得高度
import { outerConfig } from '../config/outer.js'
import { worldConfig } from '../config/world.js'
import { builtOuterZones, frameToWorld, outerSpurs, polarToXZ } from './layout.js'
import { fbm, smoothstep } from './noise.js'

let features = null // 外圈的空地、支路、雪山、湖（世界座標）；config 改了要呼叫 refreshGround()

/** 開發面板改了世界或外圈的設定：下次取高度時重新算外圈的地形 */
export function refreshGround() {
  features = null
}

// 外圈區域的地形特徵換成世界座標（算一次存起來，groundHeight 每格都會被呼叫很多次）
function buildFeatures() {
  const clearings = []
  const peaks = []
  const lakes = []
  for (const { settings, frame } of builtOuterZones()) {
    const cos = Math.cos(frame.ry)
    const sin = Math.sin(frame.ry)
    for (const c of settings.clearings) clearings.push({ ...frameToWorld(frame, c.x, c.z), radius: c.radius })
    for (const p of settings.mountain?.peaks ?? []) {
      // 山的兩個半徑沿著區域的座標軸：across 是左右（區域的 X）、along 是前後（區域的 Z）
      peaks.push({ ...frameToWorld(frame, p.x, p.z), cos, sin, along: p.along, across: p.across, height: p.height, reach: Math.max(p.along, p.across) })
    }
    if (settings.lake) {
      const l = settings.lake
      lakes.push({ ...frameToWorld(frame, l.x, l.z), radius: l.radius, shore: l.shore, level: l.level })
    }
  }
  const spurs = outerSpurs().map((s) => {
    const start = polarToXZ(s.from, s.bearing)
    const end = polarToXZ(s.to, s.bearing)
    return { start, dx: end.x - start.x, dz: end.z - start.z, length: s.to - s.from }
  })
  return { clearings, spurs, peaks, lakes }
}

function getFeatures() {
  features ??= buildFeatures()
  return features
}

// 點到支路中線（線段）的距離
function distanceToSpur(spur, x, z) {
  const t = Math.max(0, Math.min(1, ((x - spur.start.x) * spur.dx + (z - spur.start.z) * spur.dz) / spur.length ** 2))
  return Math.hypot(x - spur.start.x - spur.dx * t, z - spur.start.z - spur.dz * t)
}

// 0～1：這裡被整平的程度（空地、支路是 1，邊緣漸漸變回 0）
function flatness(f, x, z) {
  const blend = outerConfig.clearingBlend
  let amount = 0
  for (const c of f.clearings) {
    const d = Math.hypot(x - c.x, z - c.z)
    if (d < c.radius + blend) amount = Math.max(amount, 1 - smoothstep(c.radius, c.radius + blend, d))
  }
  const flatHalf = outerConfig.spur.width / 2 + outerConfig.spur.flatMargin
  for (const s of f.spurs) {
    const d = distanceToSpur(s, x, z)
    if (d < flatHalf + blend) amount = Math.max(amount, 1 - smoothstep(flatHalf, flatHalf + blend, d))
  }
  return amount
}

// 雪山的高度（幾座山取最高的）：橢圓形，離山頂越遠越低，power 越大山腳越平緩
function mountainHeight(f, x, z) {
  let height = 0
  for (const p of f.peaks) {
    const dx = x - p.x
    const dz = z - p.z
    if (Math.abs(dx) > p.reach || Math.abs(dz) > p.reach) continue
    const lx = dx * p.cos - dz * p.sin // 換到區域的座標（只轉、不移）
    const lz = dx * p.sin + dz * p.cos
    const d = Math.hypot(lx / p.across, lz / p.along)
    if (d < 1) height = Math.max(height, p.height * (1 - d) ** outerConfig.ski.mountain.power)
  }
  return height
}

export function groundHeight(x, z) {
  const { islandRadius, beachWidth, seaLevel, hills } = worldConfig
  const f = getFeatures()
  const r = Math.hypot(x, z)
  const beachStart = islandRadius - beachWidth
  let height = 0

  // 外圈小丘：從 hills.start 隆起，接近海灘時降回平地；外圈區域的空地和支路整平
  const rise = smoothstep(hills.start, hills.start + hills.ramp, r)
  const fall = 1 - smoothstep(beachStart - hills.fade, beachStart, r)
  if (rise > 0 && fall > 0) {
    const flat = flatness(f, x, z)
    if (flat < 1) height += hills.height * rise * fall * (1 - flat) * fbm(x * hills.scale, z * hills.scale, hills.octaves)
  }

  // 雪山（滑雪場）
  if (f.peaks.length) height += mountainHeight(f, x, z)

  // 湖：湖面是平的冰（level），岸邊斜坡接回四周的地面
  for (const lake of f.lakes) {
    const d = Math.hypot(x - lake.x, z - lake.z)
    if (d < lake.radius + lake.shore) height += (lake.level - height) * (1 - smoothstep(lake.radius, lake.radius + lake.shore, d))
  }

  // 海灘：從 beachStart 開始往下，在海岸線剛好碰到海面，之後以同樣斜率繼續往下
  if (r > beachStart) {
    const t = (r - beachStart) / beachWidth
    height += seaLevel * (t <= 1 ? t * t : 2 * t - 1)
  }
  return height
}

/** (x, z) 在外圈區域的空地或支路上（再往外 margin 公尺也算），或在雪山的林木線以上：松樹不長在這裡 */
export function isOuterClearing(x, z, margin = 0) {
  const f = getFeatures()
  if (f.peaks.length && mountainHeight(f, x, z) > outerConfig.ski.mountain.treeline) return true
  for (const c of f.clearings) {
    if (Math.hypot(x - c.x, z - c.z) < c.radius + margin) return true
  }
  const half = outerConfig.spur.width / 2 + outerConfig.spur.flatMargin + margin
  return f.spurs.some((s) => distanceToSpur(s, x, z) < half)
}

/** 能走的最大半徑（不能走進海裡） */
export function walkableRadius() {
  return worldConfig.islandRadius - worldConfig.walkMargin
}
