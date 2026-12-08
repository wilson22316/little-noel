// 中央巨大聖誕樹的外觀（spec 2.1）：分層樹葉、吊飾、會閃的燈串、旋轉的樹頂星星、樹下禮物
// 外觀包成獨立模組，之後可換成 Blender 模型；碰撞只用 colliders（樹下的圓形矮牆）
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { styleConfig } from '../../config/style.js'
import { townConfig } from '../../config/town.js'
import { worldConfig } from '../../config/world.js'
import { createGroundGlow, createHalos, releaseNight } from '../nightGlow.js'
import { createRandom } from '../noise.js'
import { SELF_LIT } from '../postprocess/paperPost.js'
import { createBuilder, paintStripes, shade } from './kit.js'

const TRUNK_SIDES = 12
const TRUNK_TOP_RATIO = 0.8 // 樹幹頂端比底部細一點
const ORNAMENT_WIDTH_SEGMENTS = 10
const ORNAMENT_HEIGHT_SEGMENTS = 8
const ORNAMENT_FROM = 0.6 // 吊飾從樹葉底部往上多少開始掛
const ORNAMENT_TO_TOP = 2.5 // 吊飾掛到離樹頂多遠
const ORNAMENT_OUT = 0.25 // 吊飾往外凸出多少（佔吊飾半徑的比例）
const LIGHTS_FROM = 0.4 // 燈串從樹葉底部往上多少開始
const LIGHTS_TO_TOP = 1.2 // 燈串繞到離樹頂多遠
const STAR_POINTS = 5
const STAR_LIFT = 0.55 // 星星中心在樹頂上方多高（佔星星外半徑的比例）
const STAR_BEVEL = 0.3 // 星星邊緣圓角（佔厚度的比例）
const STAR_BEVEL_SEGMENTS = 2
const GIFT_HEIGHT_MIN = 0.7 // 禮物高度（佔寬度的比例）
const GIFT_HEIGHT_RANGE = 0.4
const GIFT_ANGLE_JITTER = 0.35 // 禮物沿著圓周的位置隨機偏移（弧度）
const GIFT_RING_JITTER = 1.2 // 禮物離樹中心的距離隨機偏移（公尺）
const GIFT_RIBBON = 0.18 // 緞帶寬度（佔禮物寬度的比例）
const GIFT_RIBBON_PROUD = 0.03 // 緞帶比盒子凸出多少
const CURB_RADIAL_SEGMENTS = 8
const CURB_TUBULAR_SEGMENTS = 96
const CURB_SINK = 0.4 // 矮牆埋進地面的比例
const UNDERSIDE_SHADE = 0.35 // 每層樹葉底面比較暗（樹裡的燈照到底面時才不會出現亮綠色的圈）
const CAP_EPSILON = 1e-3

export function createChristmasTree() {
  const t = townConfig.tree
  const colors = styleConfig.town
  const random = createRandom(worldConfig.seed)
  const builder = createBuilder({ bulbRadius: t.lights.radius })

  // 樹幹與分層的樹葉
  builder.solid(
    new THREE.CylinderGeometry(t.trunkRadius * TRUNK_TOP_RATIO, t.trunkRadius, t.trunkHeight, TRUNK_SIDES),
    styleConfig.trunkColor,
    { y: t.trunkHeight / 2 },
  )
  const foliageColors = [colors.treeGreen, shade(colors.treeGreen, UNDERSIDE_SHADE)]
  for (const tier of t.tiers) {
    const cone = paintStripes(new THREE.ConeGeometry(tier.radius, tier.height, t.sides), foliageColors, (x, y) =>
      y < -tier.height / 2 + CAP_EPSILON ? 1 : 0,
    )
    builder.solid(cone, null, { y: tier.base + tier.height / 2 })
  }

  // 外輪廓：某個高度上最外面那層樹葉的半徑（吊飾和燈串貼著它）
  const bottom = t.tiers[0].base
  const top = Math.max(...t.tiers.map((tier) => tier.base + tier.height))
  const outline = (y) =>
    Math.max(0, ...t.tiers.map((tier) => (y < tier.base || y > tier.base + tier.height ? 0 : tier.radius * (1 - (y - tier.base) / tier.height))))

  // 吊飾
  for (let i = 0; i < t.ornaments.count; i++) {
    const y = bottom + ORNAMENT_FROM + random() * (top - bottom - ORNAMENT_FROM - ORNAMENT_TO_TOP)
    const angle = random() * Math.PI * 2
    const r = outline(y) + t.ornaments.radius * ORNAMENT_OUT
    builder.solid(
      new THREE.SphereGeometry(t.ornaments.radius, ORNAMENT_WIDTH_SEGMENTS, ORNAMENT_HEIGHT_SEGMENTS),
      colors.ornaments[i % colors.ornaments.length],
      { x: Math.sin(angle) * r, y, z: -Math.cos(angle) * r },
    )
  }

  // 燈串：由下往上繞圈
  const phases = []
  for (let i = 0; i < t.lights.count; i++) {
    const f = i / (t.lights.count - 1)
    const y = bottom + LIGHTS_FROM + f * (top - bottom - LIGHTS_FROM - LIGHTS_TO_TOP)
    const angle = f * t.lights.turns * Math.PI * 2
    const r = outline(y) + t.lights.radius / 2
    builder.bulb(Math.sin(angle) * r, y, -Math.cos(angle) * r, colors.bulbs[i % colors.bulbs.length])
    phases.push(random() * Math.PI * 2)
  }

  // 樹下的禮物
  const g = t.gifts
  for (let i = 0; i < g.count; i++) {
    const size = g.minSize + random() * (g.maxSize - g.minSize)
    const height = size * (GIFT_HEIGHT_MIN + random() * GIFT_HEIGHT_RANGE)
    const angle = (i / g.count) * Math.PI * 2 + (random() - 0.5) * GIFT_ANGLE_JITTER
    const r = g.ring + (random() - 0.5) * GIFT_RING_JITTER
    const box = colors.gifts[i % colors.gifts.length]
    const ribbon = box === colors.gold ? colors.red : colors.gold
    const ribbonWidth = size * GIFT_RIBBON
    builder.begin({ x: Math.sin(angle) * r, z: -Math.cos(angle) * r, ry: random() * Math.PI })
    builder.solid(new THREE.BoxGeometry(size, height, size), box, { y: height / 2 })
    const wrap = size + GIFT_RIBBON_PROUD * 2
    builder.solid(new THREE.BoxGeometry(ribbonWidth, height + GIFT_RIBBON_PROUD, wrap), ribbon, { y: height / 2 })
    builder.solid(new THREE.BoxGeometry(wrap, height + GIFT_RIBBON_PROUD, ribbonWidth), ribbon, { y: height / 2 })
    builder.end()
  }

  // 樹下的圓形矮牆
  const c = t.curb
  builder.solid(new THREE.TorusGeometry(c.radius, c.tube, CURB_RADIAL_SEGMENTS, CURB_TUBULAR_SEGMENTS), colors.stone, {
    y: c.tube * (1 - CURB_SINK),
    rx: Math.PI / 2,
  })

  const built = builder.build()
  const group = new THREE.Group()
  group.add(built.object)

  // 樹頂星星：兩片星星十字交叉（從哪個方向看都是星星），一直發亮、慢慢旋轉；夜晚加上光暈
  const s = t.star
  const shape = new THREE.Shape()
  for (let i = 0; i < STAR_POINTS * 2; i++) {
    const r = i % 2 ? s.inner : s.outer
    const angle = (i / (STAR_POINTS * 2)) * Math.PI * 2 + Math.PI / 2
    if (i === 0) shape.moveTo(Math.cos(angle) * r, Math.sin(angle) * r)
    else shape.lineTo(Math.cos(angle) * r, Math.sin(angle) * r)
  }
  const starPiece = new THREE.ExtrudeGeometry(shape, {
    depth: s.depth,
    bevelSize: s.depth * STAR_BEVEL,
    bevelThickness: s.depth * STAR_BEVEL,
    bevelSegments: STAR_BEVEL_SEGMENTS,
  }).center()
  const starGeometry = mergeGeometries([starPiece, starPiece.clone().rotateY(Math.PI / 2)])
  starPiece.dispose()
  const star = new THREE.Mesh(starGeometry, new THREE.MeshBasicMaterial({ color: colors.star, ...SELF_LIT }))
  const starHeight = top + s.outer * STAR_LIFT
  star.position.y = starHeight
  const halo = createHalos([0, starHeight, 0], s.halo)
  group.add(star, halo)

  // 夜晚聖誕樹照亮廣場：地面上一圈暖光（不用真的光源，手機比較順）
  const glow = createGroundGlow(t.glow.radius, 'treeGlow')
  glow.position.y = t.glow.height
  group.add(glow)

  const twinkleColor = new THREE.Color()

  return {
    object: group,
    /** 碰撞範圍：樹下的矮牆 */
    colliders: [{ type: 'circle', x: 0, z: 0, r: c.radius + c.tube }],
    update(dt, elapsed) {
      star.rotation.y = elapsed * s.spin
      // 燈串閃爍：每顆燈泡的亮度各自在 twinkleMin～1 之間變化
      const { twinkleSpeed, twinkleMin } = t.lights
      for (let i = 0; i < phases.length; i++) {
        const wave = (Math.sin(elapsed * twinkleSpeed + phases[i]) + 1) / 2
        built.bulbs.setColorAt(i, twinkleColor.copy(built.bulbColors[i]).multiplyScalar(twinkleMin + (1 - twinkleMin) * wave))
      }
      built.bulbs.instanceColor.needsUpdate = true
    },
    dispose() {
      built.dispose()
      starGeometry.dispose()
      star.material.dispose()
      halo.geometry.dispose()
      releaseNight(halo.material)
      glow.geometry.dispose()
      releaseNight(glow.material)
    },
  }
}
