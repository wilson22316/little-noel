// 百種麵包店 Hundred Loaves Bakery 的外觀：奶油色的人字屋頂小店、條紋遮陽棚、門口壁燈、山牆上的大麵包
// 室內在階段 2；之後可整個換成 Blender 模型（roadmap 階段 6）
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { styleConfig } from '../../config/style.js'
import { townConfig } from '../../config/town.js'
import { addAwning, addBulbString } from './kit.js'

const ROUND_SEGMENTS = 3
const ROUNDING = 0.3
const BASE_BAND = { height: 0.9, proud: 0.05 } // 牆腳的深色腰帶
const ROOF = { thickness: 0.45, overhang: 0.6 } // 屋頂積雪板
const CHIMNEY = { size: 1.1, height: 2.6, x: 0.25, z: -0.2, snow: 0.25 } // 煙囪（x、z 佔寬度、深度的比例）
const DOOR = { width: 2.2, height: 3.1, depth: 0.2 }
const DISPLAY = { x: 0.3, y: 2.2, width: 3.6, height: 2.6 } // 櫥窗（x 佔寬度的比例）
const FRAME = 0.35
const FRAME_DEPTH = 0.12
const GLASS_LIFT = 0.02
const AWNING = { width: 4.2, depth: 1.6, stripes: 6, tilt: 0.4, y: 3.9 }
const LANTERN = { x: 1.7, y: 3, size: 0.35, height: 0.5, out: 0.35, bracket: 0.08 } // 門口兩盞壁燈
const SIGN = { y: 5.5, width: 11, height: 1.5 }
const LOAF = { height: 1.8, depth: 0.9, lift: 0.42, out: 0.6, segments: 24 } // 山牆上的大麵包（lift 佔屋頂高度的比例）
const SCORE = { count: 3, length: 1.5, width: 0.22, depth: 0.12, tilt: 0.6, sink: 0.05 } // 麵包表面的割紋
const BULB_OUT = 0.15 // 山牆燈串離屋頂多遠

/** 把麵包店的零件加進 builder；回傳自己座標系的碰撞物 */
export function addBakery(builder, place) {
  const s = townConfig.bakery
  const colors = styleConfig.town
  const { width: W, depth: D, height: H, roofHeight: R } = s
  const front = D / 2

  // 牆、牆腳、山牆（三角形，和牆同色）
  builder.solid(new RoundedBoxGeometry(W, H, D, ROUND_SEGMENTS, ROUNDING), colors.bakery, { y: H / 2 })
  builder.solid(new THREE.BoxGeometry(W + BASE_BAND.proud * 2, BASE_BAND.height, D + BASE_BAND.proud * 2), colors.bakeryTrim, {
    y: BASE_BAND.height / 2,
  })
  const gable = new THREE.Shape()
  gable.moveTo(-W / 2, 0)
  gable.lineTo(W / 2, 0)
  gable.lineTo(0, R)
  gable.closePath()
  builder.solid(new THREE.ExtrudeGeometry(gable, { depth: D, bevelEnabled: false }), colors.bakery, { y: H, z: -D / 2 })

  // 人字屋頂：左右兩片積雪板
  const slope = Math.atan2(R, W / 2)
  const slopeLength = Math.hypot(W / 2, R) + ROOF.overhang * 2
  for (const side of [-1, 1]) {
    builder.solid(new THREE.BoxGeometry(slopeLength, ROOF.thickness, D + ROOF.overhang * 2), styleConfig.snowColor, {
      x: side * (W / 4 + (Math.sin(slope) * ROOF.thickness) / 2),
      y: H + R / 2 + (Math.cos(slope) * ROOF.thickness) / 2,
      rz: -side * slope,
    })
  }

  // 煙囪
  const chimneyX = W * CHIMNEY.x
  const chimneyBase = H + R * (1 - chimneyX / (W / 2))
  builder.solid(new THREE.BoxGeometry(CHIMNEY.size, CHIMNEY.height, CHIMNEY.size), colors.chimney, {
    x: chimneyX,
    y: chimneyBase + CHIMNEY.height / 2 - CHIMNEY.size,
    z: D * CHIMNEY.z,
  })
  builder.solid(new THREE.BoxGeometry(CHIMNEY.size, CHIMNEY.snow, CHIMNEY.size), styleConfig.snowColor, {
    x: chimneyX,
    y: chimneyBase + CHIMNEY.height - CHIMNEY.size + CHIMNEY.snow / 2,
    z: D * CHIMNEY.z,
  })

  // 大門、櫥窗、遮陽棚
  builder.solid(new THREE.BoxGeometry(DOOR.width, DOOR.height, DOOR.depth), colors.door, { y: DOOR.height / 2, z: front })
  for (const side of [-1, 1]) {
    const x = side * W * DISPLAY.x
    builder.solid(new THREE.BoxGeometry(DISPLAY.width + FRAME, DISPLAY.height + FRAME, FRAME_DEPTH), colors.bakeryTrim, {
      x,
      y: DISPLAY.y,
      z: front + FRAME_DEPTH / 2,
    })
    builder.window(new THREE.PlaneGeometry(DISPLAY.width, DISPLAY.height), { x, y: DISPLAY.y, z: front + FRAME_DEPTH + GLASS_LIFT })
    addAwning(
      builder,
      { width: AWNING.width, depth: AWNING.depth, stripes: AWNING.stripes, colors: colors.bakeryStripes, tilt: AWNING.tilt },
      { x, y: AWNING.y, z: front },
    )
  }

  // 門口兩盞壁燈（夜晚亮起、有光暈）
  for (const side of [-1, 1]) {
    const x = side * LANTERN.x
    const z = front + LANTERN.out
    builder.solid(new THREE.BoxGeometry(LANTERN.bracket, LANTERN.bracket, LANTERN.out), colors.iron, {
      x,
      y: LANTERN.y + LANTERN.height / 2,
      z: front + LANTERN.out / 2,
    })
    builder.lamp(new THREE.BoxGeometry(LANTERN.size, LANTERN.height, LANTERN.size), { x, y: LANTERN.y, z })
    builder.halo(x, LANTERN.y, z)
  }

  // 招牌
  builder.sign(place.name, { width: SIGN.width, height: SIGN.height }, { y: SIGN.y, z: front })

  // 山牆上的大麵包，表面有斜的割紋
  const loafY = H + R * LOAF.lift
  const loafZ = front + LOAF.out
  const loafRadius = s.loafLength / 2
  builder.solid(new THREE.SphereGeometry(1, LOAF.segments, LOAF.segments / 2), colors.bread, {
    y: loafY,
    z: loafZ,
    sx: loafRadius,
    sy: LOAF.height / 2,
    sz: LOAF.depth,
  })
  for (let i = 0; i < SCORE.count; i++) {
    const x = (i - (SCORE.count - 1) / 2) * (loafRadius / SCORE.count) * 2
    const bulge = Math.sqrt(Math.max(0, 1 - (x / loafRadius) ** 2)) // 麵包表面在這個位置有多凸
    builder.solid(new THREE.BoxGeometry(SCORE.length * bulge, SCORE.width, SCORE.depth), colors.cream, {
      x,
      y: loafY,
      z: loafZ + LOAF.depth * bulge - SCORE.sink,
      rz: SCORE.tilt,
    })
  }

  // 山牆兩條斜邊的燈串
  const eaveY = H + BULB_OUT
  const ridgeY = H + R + BULB_OUT
  const bulbZ = front + ROOF.overhang + BULB_OUT
  addBulbString(builder, { x: -W / 2 - ROOF.overhang, y: eaveY, z: bulbZ }, { x: 0, y: ridgeY, z: bulbZ })
  addBulbString(builder, { x: 0, y: ridgeY, z: bulbZ }, { x: W / 2 + ROOF.overhang, y: eaveY, z: bulbZ })

  return [{ type: 'box', x: 0, z: 0, halfWidth: W / 2, halfDepth: D / 2 }]
}
