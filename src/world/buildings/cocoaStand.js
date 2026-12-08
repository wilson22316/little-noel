// 熱可可攤 Cozy Cocoa 的外觀：小攤位、出餐窗口與櫃台、條紋遮陽棚、屋頂的大杯熱可可
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { styleConfig } from '../../config/style.js'
import { townConfig } from '../../config/town.js'
import { addAwning, addBulbString } from './kit.js'

const ROUND_SEGMENTS = 3
const ROUNDING = 0.25
const ROOF = { thickness: 0.35, overhang: 0.2 } // 屋頂積雪
const COUNTER = { width: 0.8, depth: 0.7, thickness: 0.15, y: 1.05 } // 櫃台（width 佔攤位寬度的比例）
const SERVICE = { width: 0.7, height: 1.1, y: 1.75 } // 出餐窗口（width 佔攤位寬度的比例）
const FRAME = 0.25
const FRAME_DEPTH = 0.1
const GLASS_LIFT = 0.02
const AWNING = { width: 0.9, depth: 1.4, stripes: 7, tilt: 0.45, y: 2.5 }
const SIGN = { y: 2.95, width: 4.6, height: 0.6 }
const MUG_SIDES = 24
const BAND = { height: 0.35, proud: 0.03 } // 杯子上的白色條紋
const COCOA_SINK = 0.15 // 可可液面比杯口低多少
const COCOA_RIM = 0.92 // 可可液面半徑（佔杯子半徑的比例）
const CREAM = { radius: 0.78, squash: 0.55, sink: 0.1 } // 鮮奶油（半徑佔杯子半徑的比例）
const HANDLE = { radius: 0.32, tube: 0.18, out: 0.35 } // 把手（radius 佔杯子高度的比例；out 佔把手半徑）
const MARSHMALLOW = { size: 0.32, count: 3, ring: 0.45, rise: 0.35 } // 棉花糖（ring 佔杯子半徑）
const MARSHMALLOW_ROUNDING = 0.08
const MUG_SEGMENTS = 16
const BULB_SAG = 0.12

/** 把熱可可攤的零件加進 builder；回傳自己座標系的碰撞物 */
export function addCocoaStand(builder, place) {
  const s = townConfig.cocoaStand
  const colors = styleConfig.town
  const { width: W, depth: D, height: H } = s

  // 攤位、屋頂積雪、櫃台
  builder.solid(new RoundedBoxGeometry(W, H, D, ROUND_SEGMENTS, ROUNDING), colors.cocoaStand, { y: H / 2 })
  builder.solid(
    new RoundedBoxGeometry(W + ROOF.overhang * 2, ROOF.thickness, D + ROOF.overhang * 2, ROUND_SEGMENTS, ROOF.thickness / 2),
    styleConfig.snowColor,
    { y: H + ROOF.thickness / 2 },
  )
  builder.solid(new THREE.BoxGeometry(W * COUNTER.width, COUNTER.thickness, COUNTER.depth), colors.cream, {
    y: COUNTER.y,
    z: D / 2 + COUNTER.depth / 2,
  })

  // 出餐窗口（夜晚會亮）
  const serviceWidth = W * SERVICE.width
  builder.solid(new THREE.BoxGeometry(serviceWidth + FRAME, SERVICE.height + FRAME, FRAME_DEPTH), colors.cream, {
    y: SERVICE.y,
    z: D / 2 + FRAME_DEPTH / 2,
  })
  builder.window(new THREE.PlaneGeometry(serviceWidth, SERVICE.height), { y: SERVICE.y, z: D / 2 + FRAME_DEPTH + GLASS_LIFT })

  // 遮陽棚與前緣的燈串
  const awningWidth = W * AWNING.width
  const edge = addAwning(
    builder,
    { width: awningWidth, depth: AWNING.depth, stripes: AWNING.stripes, colors: colors.cocoaStripes, tilt: AWNING.tilt },
    { y: AWNING.y, z: D / 2 },
  )
  const bulbY = AWNING.y + edge.y
  const bulbZ = D / 2 + edge.z
  addBulbString(builder, { x: -awningWidth / 2, y: bulbY, z: bulbZ }, { x: awningWidth / 2, y: bulbY, z: bulbZ }, BULB_SAG)

  // 招牌
  builder.sign(place.name, { width: SIGN.width, height: SIGN.height }, { y: SIGN.y, z: D / 2 })

  // 屋頂的大杯熱可可：杯身、白色條紋、可可、鮮奶油、棉花糖、把手
  const r = s.mugRadius
  const h = s.mugHeight
  builder.begin({ y: H + ROOF.thickness })
  builder.solid(new THREE.CylinderGeometry(r, r, h, MUG_SIDES), colors.mug, { y: h / 2 })
  builder.solid(new THREE.CylinderGeometry(r + BAND.proud, r + BAND.proud, BAND.height, MUG_SIDES), styleConfig.snowColor, { y: h / 2 })
  builder.solid(new THREE.CylinderGeometry(r * COCOA_RIM, r * COCOA_RIM, COCOA_SINK, MUG_SIDES), colors.cocoa, { y: h - COCOA_SINK / 2 })
  builder.solid(new THREE.SphereGeometry(r * CREAM.radius, MUG_SEGMENTS, MUG_SEGMENTS / 2), styleConfig.snowColor, {
    y: h - CREAM.sink,
    sy: CREAM.squash,
  })
  for (let i = 0; i < MARSHMALLOW.count; i++) {
    const angle = (i / MARSHMALLOW.count) * Math.PI * 2
    builder.solid(
      new RoundedBoxGeometry(MARSHMALLOW.size, MARSHMALLOW.size, MARSHMALLOW.size, ROUND_SEGMENTS, MARSHMALLOW_ROUNDING),
      colors.cream,
      { x: Math.cos(angle) * r * MARSHMALLOW.ring, y: h + MARSHMALLOW.rise, z: Math.sin(angle) * r * MARSHMALLOW.ring, ry: angle },
    )
  }
  const handleRadius = h * HANDLE.radius
  builder.solid(new THREE.TorusGeometry(handleRadius, HANDLE.tube, MUG_SEGMENTS / 2, MUG_SEGMENTS), colors.mug, {
    x: r + handleRadius * HANDLE.out,
    y: h / 2,
  })
  builder.end()

  return [{ type: 'box', x: 0, z: COUNTER.depth / 2, halfWidth: W / 2, halfDepth: D / 2 + COUNTER.depth / 2 }]
}
