// 禮物店 The Ribbon Box 的外觀：整棟像一個綁著緞帶與蝴蝶結的禮物盒
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { styleConfig } from '../../config/style.js'
import { townConfig } from '../../config/town.js'
import { addBulbString } from './kit.js'

const ROUND_SEGMENTS = 3
const ROUNDING = 0.4 // 盒身圓角
const RIBBON_PROUD = 0.06 // 緞帶比盒身凸出多少
const BOW_RADIAL_SEGMENTS = 10
const BOW_TUBULAR_SEGMENTS = 28
const BOW_SPREAD = 0.85 // 兩個圈離中心多遠（佔圈半徑的比例）
const BOW_LIFT = 0.75 // 圈的中心比盒頂高多少（佔圈半徑的比例）
const BOW_TILT = 0.55 // 圈往外倒的角度（弧度）
const BOW_TURN = 0.35 // 圈轉一點角度，側面看才有立體感（弧度）
const KNOT_RADIUS = 0.6 // 中間的結（佔緞帶寬度的比例）
const DOOR = { width: 2, height: 2.8, depth: 0.2 }
const DISPLAY = { x: 0.3, y: 1.9, width: 3.2, height: 2.4 } // 一樓櫥窗（x 佔寬度的比例）
const UPPER = { y: 0.72, width: 1.8, height: 1.6 } // 二樓窗戶（y 佔高度的比例）
const FRAME = 0.3 // 窗框比窗戶大多少
const FRAME_DEPTH = 0.12
const GLASS_LIFT = 0.02 // 玻璃在窗框前面一點點
const SIGN = { y: 3.9, width: 7, height: 1.3 }
const BULB_DROP = 0.15 // 燈串掛在盒頂下方多少
const BULB_OUT = 0.2 // 燈串離牆多遠
const BULB_SAG = 0.4 // 燈串中間下垂多少

/** 把禮物店的零件加進 builder；回傳自己座標系的碰撞物 */
export function addGiftShop(builder, place) {
  const s = townConfig.giftShop
  const colors = styleConfig.town
  const { width: W, depth: D, height: H } = s
  const front = D / 2 + RIBBON_PROUD

  // 盒身與十字緞帶
  builder.solid(new RoundedBoxGeometry(W, H, D, ROUND_SEGMENTS, ROUNDING), colors.giftShop, { y: H / 2 })
  builder.solid(new THREE.BoxGeometry(s.ribbonWidth, H + RIBBON_PROUD, D + RIBBON_PROUD * 2), colors.gold, { y: H / 2 })
  builder.solid(new THREE.BoxGeometry(W + RIBBON_PROUD * 2, H + RIBBON_PROUD, s.ribbonWidth), colors.gold, { y: H / 2 })

  // 屋頂的蝴蝶結：兩個斜放的圈＋中間的結
  for (const side of [-1, 1]) {
    builder.solid(new THREE.TorusGeometry(s.bowRadius, s.bowTube, BOW_RADIAL_SEGMENTS, BOW_TUBULAR_SEGMENTS), colors.gold, {
      x: side * s.bowRadius * BOW_SPREAD,
      y: H + s.bowRadius * BOW_LIFT,
      ry: side * BOW_TURN,
      rz: side * BOW_TILT,
    })
  }
  builder.solid(new THREE.SphereGeometry(s.ribbonWidth * KNOT_RADIUS, BOW_RADIAL_SEGMENTS, BOW_RADIAL_SEGMENTS), colors.gold, {
    y: H + s.bowTube,
  })

  // 大門在正面的緞帶上
  builder.solid(new THREE.BoxGeometry(DOOR.width, DOOR.height, DOOR.depth), colors.door, { y: DOOR.height / 2, z: front })

  // 櫥窗與二樓窗戶：窗框＋夜晚會亮的玻璃
  for (const side of [-1, 1]) {
    const x = side * W * DISPLAY.x
    addWindow(builder, x, DISPLAY.y, DISPLAY.width, DISPLAY.height, D / 2)
    addWindow(builder, x, H * UPPER.y, UPPER.width, UPPER.height, D / 2)
  }

  // 招牌
  builder.sign(place.name, { width: SIGN.width, height: SIGN.height }, { y: SIGN.y, z: front })

  // 盒頂邊緣的燈串（緞帶兩側各一串）
  const y = H - BULB_DROP
  const z = front + BULB_OUT
  addBulbString(builder, { x: -W / 2, y, z }, { x: -s.ribbonWidth / 2, y, z }, BULB_SAG)
  addBulbString(builder, { x: s.ribbonWidth / 2, y, z }, { x: W / 2, y, z }, BULB_SAG)

  return [{ type: 'box', x: 0, z: 0, halfWidth: W / 2, halfDepth: D / 2 }]
}

function addWindow(builder, x, y, width, height, wall) {
  const colors = styleConfig.town
  builder.solid(new THREE.BoxGeometry(width + FRAME, height + FRAME, FRAME_DEPTH), colors.cream, { x, y, z: wall + FRAME_DEPTH / 2 })
  builder.window(new THREE.PlaneGeometry(width, height), { x, y, z: wall + FRAME_DEPTH + GLASS_LIFT })
}
