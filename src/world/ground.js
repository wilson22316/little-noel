// 地面高度：市區是平地、外圈有起伏的小丘、海邊往下斜到海面以下
// 角色走路、放樹、放建築都用這個函式取得高度
import { worldConfig } from '../config/world.js'
import { fbm, smoothstep } from './noise.js'

export function groundHeight(x, z) {
  const { islandRadius, beachWidth, seaLevel, hills } = worldConfig
  const r = Math.hypot(x, z)
  const beachStart = islandRadius - beachWidth
  let height = 0

  // 外圈小丘：從 hills.start 隆起，接近海灘時降回平地
  const rise = smoothstep(hills.start, hills.start + hills.ramp, r)
  const fall = 1 - smoothstep(beachStart - hills.fade, beachStart, r)
  if (rise > 0 && fall > 0) {
    height += hills.height * rise * fall * fbm(x * hills.scale, z * hills.scale, hills.octaves)
  }

  // 海灘：從 beachStart 開始往下，在海岸線剛好碰到海面，之後以同樣斜率繼續往下
  if (r > beachStart) {
    const t = (r - beachStart) / beachWidth
    height += seaLevel * (t <= 1 ? t * t : 2 * t - 1)
  }
  return height
}

/** 能走的最大半徑（不能走進海裡） */
export function walkableRadius() {
  return worldConfig.islandRadius - worldConfig.walkMargin
}
