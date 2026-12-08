// 甜點店 Candy Cane Corner 的外觀：粉色小店、糖霜屋頂、條紋遮陽棚、門口兩根拐杖糖、屋頂的棒棒糖
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { styleConfig } from '../../config/style.js'
import { townConfig } from '../../config/town.js'
import { createRandom } from '../noise.js'
import { addAwning, addBulbString, paintStripes } from './kit.js'

const ROUND_SEGMENTS = 3
const ROUNDING = 0.35
const ICING = { thickness: 0.5, overhang: 0.25 } // 屋頂的白色糖霜
const DRIP = { count: 14, radius: 0.2, minLength: 0.3, maxLength: 1, segments: 8 } // 糖霜往下滴
const DRIP_SEED = 7 // 滴下長度的亂數種子
const AWNING = { width: 0.85, depth: 2.2, stripes: 9, tilt: 0.4, y: 3.9 } // width 佔店面寬度的比例
const CANE_SIDES = 16
const CANE_HEIGHT_SEGMENTS = 24
const CANE_STRIPE_PITCH = 1.1 // 拐杖糖條紋繞一圈的高度
const CANE_OUT = 0.3 // 拐杖糖離店面側邊多遠
const CANE_FRONT = 0.6 // 拐杖糖在店面前方多遠
const HOOK = { radius: 0.75, segments: 24, stripeAngle: 0.35 } // 拐杖糖的彎鉤（條紋間隔：弧度）
const LOLLIPOP = { stick: 0.15, stickHeight: 2.4, thickness: 0.45, slices: 8, segments: 32, back: 0.25 } // back：棒棒糖在屋頂的前後位置（佔深度的比例）
const DOOR = { width: 1.9, height: 2.7, depth: 0.2 }
const DISPLAY = { x: 0.28, y: 1.8, width: 3, height: 2.2 }
const FRAME = 0.3
const FRAME_DEPTH = 0.12
const GLASS_LIFT = 0.02
const SIGN = { y: 4.9, width: 8, height: 1.3 }
const BULB_OUT = 0.35 // 燈串離牆多遠
const BULB_SAG = 0.2
const STICK_SIDES = 8

/** 把甜點店的零件加進 builder；回傳自己座標系的碰撞物 */
export function addCandyShop(builder, place) {
  const s = townConfig.candyShop
  const colors = styleConfig.town
  const { width: W, depth: D, height: H } = s
  const stripes = colors.candyStripes

  // 店面與糖霜屋頂
  builder.solid(new RoundedBoxGeometry(W, H, D, ROUND_SEGMENTS, ROUNDING), colors.candyShop, { y: H / 2 })
  builder.solid(
    new RoundedBoxGeometry(W + ICING.overhang * 2, ICING.thickness, D + ICING.overhang * 2, ROUND_SEGMENTS, ICING.thickness / 2),
    styleConfig.snowColor,
    { y: H + ICING.thickness / 2 },
  )
  const random = createRandom(DRIP_SEED)
  for (let i = 0; i < DRIP.count; i++) {
    const length = DRIP.minLength + random() * (DRIP.maxLength - DRIP.minLength)
    builder.solid(new THREE.CapsuleGeometry(DRIP.radius, length, DRIP.segments / 2, DRIP.segments), styleConfig.snowColor, {
      x: -W / 2 + ((i + 0.5) / DRIP.count) * W,
      y: H - length / 2 + ICING.thickness / 2,
      z: D / 2 + ICING.overhang - DRIP.radius,
    })
  }

  // 條紋遮陽棚、大門、櫥窗
  addAwning(builder, { width: W * AWNING.width, depth: AWNING.depth, stripes: AWNING.stripes, colors: stripes, tilt: AWNING.tilt }, {
    y: AWNING.y,
    z: D / 2,
  })
  builder.solid(new THREE.BoxGeometry(DOOR.width, DOOR.height, DOOR.depth), colors.door, { y: DOOR.height / 2, z: D / 2 })
  for (const side of [-1, 1]) {
    const x = side * W * DISPLAY.x
    builder.solid(new THREE.BoxGeometry(DISPLAY.width + FRAME, DISPLAY.height + FRAME, FRAME_DEPTH), styleConfig.snowColor, {
      x,
      y: DISPLAY.y,
      z: D / 2 + FRAME_DEPTH / 2,
    })
    builder.window(new THREE.PlaneGeometry(DISPLAY.width, DISPLAY.height), { x, y: DISPLAY.y, z: D / 2 + FRAME_DEPTH + GLASS_LIFT })
  }

  // 門口兩根拐杖糖：螺旋條紋的柱子＋上面的彎鉤（往外彎）
  const caneX = W / 2 + s.caneRadius + CANE_OUT
  const caneZ = D / 2 + CANE_FRONT
  for (const side of [-1, 1]) {
    const pole = paintStripes(
      new THREE.CylinderGeometry(s.caneRadius, s.caneRadius, s.caneHeight, CANE_SIDES, CANE_HEIGHT_SEGMENTS),
      stripes,
      (x, y, z) => (y / CANE_STRIPE_PITCH + Math.atan2(z, x) / (Math.PI * 2)) * stripes.length,
    )
    builder.solid(pole, null, { x: side * caneX, y: s.caneHeight / 2, z: caneZ })
    const hook = paintStripes(
      new THREE.TorusGeometry(HOOK.radius, s.caneRadius, CANE_SIDES, HOOK.segments, Math.PI),
      stripes,
      (x, y) => Math.atan2(y, x) / HOOK.stripeAngle,
    )
    // 彎鉤的起點（局部 +X 端）接在柱子頂端；右邊那根轉 180° 往右彎
    builder.solid(hook, null, {
      x: side * (caneX + HOOK.radius),
      y: s.caneHeight,
      z: caneZ,
      ry: side > 0 ? Math.PI : 0,
    })
  }

  // 屋頂的大棒棒糖（風車條紋）
  const stickBottom = H + ICING.thickness
  builder.solid(new THREE.CylinderGeometry(LOLLIPOP.stick, LOLLIPOP.stick, LOLLIPOP.stickHeight, STICK_SIDES), styleConfig.snowColor, {
    y: stickBottom + LOLLIPOP.stickHeight / 2,
    z: D * LOLLIPOP.back,
  })
  const candy = paintStripes(
    new THREE.CylinderGeometry(s.lollipopRadius, s.lollipopRadius, LOLLIPOP.thickness, LOLLIPOP.segments),
    stripes,
    (x, y, z) => ((Math.atan2(z, x) + Math.PI) / (Math.PI * 2)) * LOLLIPOP.slices,
  )
  builder.solid(candy, null, {
    y: stickBottom + LOLLIPOP.stickHeight + s.lollipopRadius,
    z: D * LOLLIPOP.back,
    rx: Math.PI / 2,
  })

  // 招牌與屋簷的燈串
  builder.sign(place.name, { width: SIGN.width, height: SIGN.height }, { y: SIGN.y, z: D / 2 })
  const bulbY = H - DRIP.maxLength
  const bulbZ = D / 2 + BULB_OUT
  addBulbString(builder, { x: -W / 2, y: bulbY, z: bulbZ }, { x: 0, y: bulbY, z: bulbZ }, BULB_SAG)
  addBulbString(builder, { x: 0, y: bulbY, z: bulbZ }, { x: W / 2, y: bulbY, z: bulbZ }, BULB_SAG)

  return [
    { type: 'box', x: 0, z: 0, halfWidth: W / 2, halfDepth: D / 2 },
    { type: 'circle', x: -caneX, z: caneZ, r: s.caneRadius },
    { type: 'circle', x: caneX, z: caneZ, r: s.caneRadius },
  ]
}
