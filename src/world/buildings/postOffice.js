// 小精靈郵局 Elf Post Office 的外觀：寶藍色外牆、奶油色線板、積雪的人字屋頂，屋脊上有鐘樓（鐘面夜晚會亮）
// 正面：雙開門上方有半圓氣窗、招牌，山牆上有紅色封蠟的信封徽章，門口兩盞壁燈、山牆燈串
// 門口的郵筒和包裹堆在 addPostOfficeYard()（進屋後從窗戶、門口還看得到，所以和外殼分開）
// 室內在 src/world/interiors/postOffice.js；之後可整個換成 Blender 模型（roadmap 階段 6）
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { styleConfig } from '../../config/style.js'
import { townConfig } from '../../config/town.js'
import { addBulbString } from './kit.js'

const ROUND_SEGMENTS = 3
const ROUNDING = 0.25
const BASE_BAND = { height: 0.8, proud: 0.05 } // 牆腳的腰帶
const CORNICE = { height: 0.3, proud: 0.12 } // 牆頂的簷口
const ROOF = { thickness: 0.45, overhang: 0.6 } // 屋頂積雪板
const DOORWAY_LIFT = 0.01 // 門打開時看到的門洞（浮在牆前面一點點）
const FRAME = 0.3 // 窗框寬度
const FRAME_DEPTH = 0.12
const GLASS_LIFT = 0.02
const SILL = { height: 0.12, depth: 0.3, overhang: 0.15 } // 窗台
const FANLIGHT = { gap: 0.12, frame: 0.18, segments: 16 } // 門上的半圓氣窗（半徑是門寬的一半）
const LANTERN = { x: 1.95, y: 2.7, size: 0.32, height: 0.45, out: 0.35, bracket: 0.08 } // 門口兩盞壁燈
const SIGN = { y: 5.3, width: 8.5, height: 1.1 }
// 山牆上的信封徽章（lift 佔屋頂高度的比例）：信封、封口的 V 字、紅色封蠟
const ENVELOPE = { width: 2.2, height: 1.4, depth: 0.12, lift: 0.4, out: 0.1, flap: 0.07, seal: 0.28, sealDepth: 0.1, sides: 16 }
// 鐘樓：放在正面山牆頂端的後面（放在屋頂中間會被山牆擋住）；inset：離正面多遠
// 簷口、尖頂多伸出來多少、頂端的金球、鐘面浮在牆前面多少、指針（10:10）
const TOWER = { inset: 0.4, trim: 0.15, overhang: 0.3, roofSides: 4, ball: 0.22, segments: 24, faceLift: 0.02 }
const HANDS = { width: 0.08, depth: 0.04, hour: 0.45, minute: 0.68, hours: 12, minutes: 60, time: { hour: 10, minute: 10 } }
const BULB_OUT = 0.15 // 山牆燈串離屋頂多遠
const DOOR_GLASS = { width: 0.55, height: 0.32, y: 0.72, lift: 0.01 } // 門板上的玻璃（佔門板的比例）
const MAIL_SLOT = { width: 0.5, height: 0.06, y: 0.45, depth: 0.025 } // 門板上的黃銅投信口（寬、中心高度佔門板的比例）

// 門口的紅色郵筒：圓頂（高度佔半徑的比例）、底座比郵筒寬多少（比例）、投信口、白色名牌（y、base 佔郵筒高度的比例）
const PILLAR = { sides: 16, dome: 0.6, band: 0.06, slot: { width: 0.3, height: 0.05, depth: 0.05, y: 0.78 }, plate: { width: 0.22, height: 0.14, y: 0.58 }, base: 0.08 }
// 門口的包裹堆（自己的座標；on：疊在第幾個上面）
const PARCEL_STACK = [
  { width: 0.9, height: 0.6, depth: 0.7, x: 0, z: 0, ry: 0.1 },
  { width: 0.7, height: 0.5, depth: 0.6, x: 0.85, z: 0.15, ry: -0.25 },
  { width: 0.6, height: 0.45, depth: 0.5, x: 0.05, z: 0, ry: 0.4, on: 0 },
  { width: 0.5, height: 0.35, depth: 0.45, x: 0.85, z: 0.1, ry: 0.1, on: 1 },
  { width: 0.4, height: 0.3, depth: 0.35, x: -0.65, z: 0.35, ry: -0.5 },
]
const PARCEL_STRING = 0.03
const PARCEL_COLLIDER_MARGIN = 0.1

/**
 * 把郵局的零件加進 builder；回傳自己座標系的碰撞物
 * @param {object} [options]
 * @param {boolean} [options.door] false：不做大門（改用 door.js 會開的門板），門的位置放一片門洞
 */
export function addPostOffice(builder, place, { door = true } = {}) {
  const s = townConfig.postOffice
  const DOOR = s.door
  const colors = styleConfig.town
  const { width: W, depth: D, height: H, roofHeight: R } = s
  const front = D / 2

  // 牆、牆腳、簷口、山牆（三角形，和牆同色）
  builder.solid(new RoundedBoxGeometry(W, H, D, ROUND_SEGMENTS, ROUNDING), colors.postOffice, { y: H / 2 })
  builder.solid(new THREE.BoxGeometry(W + BASE_BAND.proud * 2, BASE_BAND.height, D + BASE_BAND.proud * 2), colors.postOfficeTrim, {
    y: BASE_BAND.height / 2,
  })
  builder.solid(new THREE.BoxGeometry(W + CORNICE.proud * 2, CORNICE.height, D + CORNICE.proud * 2), colors.postOfficeTrim, {
    y: H - CORNICE.height / 2,
  })
  const gable = new THREE.Shape()
  gable.moveTo(-W / 2, 0)
  gable.lineTo(W / 2, 0)
  gable.lineTo(0, R)
  gable.closePath()
  builder.solid(new THREE.ExtrudeGeometry(gable, { depth: D, bevelEnabled: false }), colors.postOffice, { y: H, z: -D / 2 })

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
  addClockTower(builder, s)

  // 大門、門上的半圓氣窗
  if (door) builder.solid(new THREE.BoxGeometry(DOOR.width, DOOR.height, DOOR.depth), colors.red, { y: DOOR.height / 2, z: front })
  // 門洞要在牆腳腰帶前面，門打開時腰帶才不會橫過門洞；關門時門板會把它蓋住
  else builder.window(new THREE.PlaneGeometry(DOOR.width, DOOR.height), { y: DOOR.height / 2, z: front + BASE_BAND.proud + DOORWAY_LIFT })
  const arch = DOOR.width / 2
  const archY = DOOR.height + FANLIGHT.gap
  builder.solid(new THREE.CircleGeometry(arch + FANLIGHT.frame, FANLIGHT.segments, 0, Math.PI), colors.postOfficeTrim, {
    y: archY,
    z: front + GLASS_LIFT,
  })
  builder.window(new THREE.CircleGeometry(arch, FANLIGHT.segments, 0, Math.PI), { y: archY, z: front + GLASS_LIFT * 2 })

  // 門兩邊的大窗：窗框、玻璃、窗台
  for (const w of postOfficeWindows()) {
    builder.solid(new THREE.BoxGeometry(w.width + FRAME, w.height + FRAME, FRAME_DEPTH), colors.postOfficeTrim, {
      x: w.x,
      y: w.y,
      z: front + FRAME_DEPTH / 2,
    })
    builder.window(new THREE.PlaneGeometry(w.width, w.height), { x: w.x, y: w.y, z: front + FRAME_DEPTH + GLASS_LIFT })
    builder.solid(new THREE.BoxGeometry(w.width + FRAME + SILL.overhang * 2, SILL.height, SILL.depth), colors.postOfficeTrim, {
      x: w.x,
      y: w.y - (w.height + FRAME) / 2 - SILL.height / 2,
      z: front + SILL.depth / 2,
    })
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

  // 招牌、山牆上的信封徽章
  builder.sign(place.name, { width: SIGN.width, height: SIGN.height }, { y: SIGN.y, z: front })
  addEnvelope(builder, { y: H + R * ENVELOPE.lift, z: front + ENVELOPE.out })

  // 山牆兩條斜邊的燈串
  const eaveY = H + BULB_OUT
  const ridgeY = H + R + BULB_OUT
  const bulbZ = front + ROOF.overhang + BULB_OUT
  addBulbString(builder, { x: -W / 2 - ROOF.overhang, y: eaveY, z: bulbZ }, { x: 0, y: ridgeY, z: bulbZ })
  addBulbString(builder, { x: 0, y: ridgeY, z: bulbZ }, { x: W / 2 + ROOF.overhang, y: eaveY, z: bulbZ })

  return [{ type: 'box', x: 0, z: 0, halfWidth: W / 2, halfDepth: D / 2 }]
}

/** 正面兩扇大窗的位置與大小（自己座標系；y 是中心高度），室內的窗戶也用這組 */
export function postOfficeWindows() {
  const w = townConfig.postOffice.windows
  return [-1, 1].map((side) => ({ x: side * w.x, y: w.y, width: w.width, height: w.height }))
}

/** 郵局雙開門的門板裝飾（door.js 的 decorate）：上面一塊玻璃（外面夜晚亮燈、裡面看出去是天色），中間黃銅投信口 */
export function decoratePostOfficeDoor(builder, leaf) {
  const glass = () => new THREE.PlaneGeometry(leaf.width * DOOR_GLASS.width, leaf.height * DOOR_GLASS.height)
  const y = leaf.height * DOOR_GLASS.y
  builder.window(glass(), { y, z: leaf.depth + DOOR_GLASS.lift })
  builder.pane(glass(), { y, z: -DOOR_GLASS.lift, ry: Math.PI })
  builder.solid(new THREE.BoxGeometry(leaf.width * MAIL_SLOT.width, MAIL_SLOT.height, MAIL_SLOT.depth), styleConfig.interiors.brass, {
    y: leaf.height * MAIL_SLOT.y,
    z: leaf.depth + MAIL_SLOT.depth / 2,
  })
}

/**
 * 門口的郵筒和包裹堆（和外殼分開：進屋後還看得到）；回傳自己座標系的碰撞物
 */
export function addPostOfficeYard(builder) {
  const s = townConfig.postOffice
  const colors = styleConfig.town
  const front = s.depth / 2

  // 紅色郵筒
  const m = s.mailbox
  const p = PILLAR
  builder.begin({ x: m.x, z: front + m.out })
  builder.solid(new THREE.CylinderGeometry(m.radius, m.radius, m.height, p.sides), colors.postBox, { y: m.height / 2 })
  builder.solid(new THREE.SphereGeometry(m.radius, p.sides, p.sides / 2, 0, Math.PI * 2, 0, Math.PI / 2), colors.postBox, {
    y: m.height,
    sy: p.dome,
  })
  builder.solid(new THREE.CylinderGeometry(m.radius * (1 + p.band), m.radius * (1 + p.band), m.height * p.base, p.sides), colors.iron, {
    y: (m.height * p.base) / 2,
  })
  builder.solid(new THREE.BoxGeometry(p.slot.width, p.slot.height, p.slot.depth), colors.iron, {
    y: m.height * p.slot.y,
    z: m.radius,
  })
  builder.solid(new THREE.BoxGeometry(p.plate.width, p.plate.height, p.slot.depth), colors.envelope, {
    y: m.height * p.plate.y,
    z: m.radius,
  })
  builder.end()

  // 包裹堆（牛皮紙＋白色綁繩）
  const tops = []
  builder.begin({ x: s.parcels.x, z: front + s.parcels.out })
  PARCEL_STACK.forEach((box, i) => {
    const y = box.on === undefined ? 0 : tops[box.on]
    tops.push(y + box.height)
    builder.begin({ x: box.x, y, z: box.z, ry: box.ry })
    builder.solid(new THREE.BoxGeometry(box.width, box.height, box.depth), colors.parcels[i % colors.parcels.length], { y: box.height / 2 })
    builder.solid(new THREE.BoxGeometry(box.width + PARCEL_STRING, box.height + PARCEL_STRING, PARCEL_STRING), colors.parcelString, {
      y: box.height / 2,
    })
    builder.solid(new THREE.BoxGeometry(PARCEL_STRING, box.height + PARCEL_STRING, box.depth + PARCEL_STRING), colors.parcelString, {
      y: box.height / 2,
    })
    builder.end()
  })
  builder.end()

  const xs = PARCEL_STACK.flatMap((b) => [b.x - b.width / 2, b.x + b.width / 2])
  const zs = PARCEL_STACK.flatMap((b) => [b.z - b.depth / 2, b.z + b.depth / 2])
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const minZ = Math.min(...zs)
  const maxZ = Math.max(...zs)
  return [
    { type: 'circle', x: m.x, z: front + m.out, r: m.radius },
    {
      type: 'box',
      x: s.parcels.x + (minX + maxX) / 2,
      z: front + s.parcels.out + (minZ + maxZ) / 2,
      halfWidth: (maxX - minX) / 2 + PARCEL_COLLIDER_MARGIN,
      halfDepth: (maxZ - minZ) / 2 + PARCEL_COLLIDER_MARGIN,
    },
  ]
}

// 屋脊上的鐘樓：塔身（從牆頂往上，下半截藏在屋頂裡）、簷口、正面的鐘（夜晚會亮）、四角尖頂和金球
function addClockTower(builder, s) {
  const t = s.tower
  const colors = styleConfig.town
  const top = s.height + s.roofHeight + t.height
  const bodyHeight = top - s.height
  builder.begin({ z: s.depth / 2 - t.size / 2 - TOWER.inset })
  builder.solid(new THREE.BoxGeometry(t.size, bodyHeight, t.size), colors.postOfficeTrim, { y: s.height + bodyHeight / 2 })
  builder.solid(new THREE.BoxGeometry(t.size + TOWER.trim * 2, TOWER.trim, t.size + TOWER.trim * 2), colors.postOffice, {
    y: top + TOWER.trim / 2,
  })
  // 四角尖頂（4 邊的圓錐轉 45° 對齊塔身）
  const roofRadius = (t.size / 2 + TOWER.overhang) * Math.SQRT2
  const roofBase = top + TOWER.trim
  builder.solid(new THREE.ConeGeometry(roofRadius, t.roofHeight, TOWER.roofSides), colors.postBox, {
    y: roofBase + t.roofHeight / 2,
    ry: Math.PI / TOWER.roofSides,
  })
  builder.solid(new THREE.SphereGeometry(TOWER.ball, TOWER.segments / 2, TOWER.segments / 4), colors.gold, {
    y: roofBase + t.roofHeight + TOWER.ball,
  })

  // 鐘：鐘面（夜晚會亮）、外框、指針（10:10）
  const clockY = s.height + s.roofHeight + t.height / 2
  const faceZ = t.size / 2 + TOWER.faceLift
  builder.solid(new THREE.CircleGeometry(t.clockRadius + TOWER.trim, TOWER.segments), colors.postOffice, { y: clockY, z: faceZ })
  builder.lamp(new THREE.CircleGeometry(t.clockRadius, TOWER.segments), { y: clockY, z: faceZ + TOWER.faceLift })
  const turn = Math.PI * 2
  const hands = [
    { length: t.clockRadius * HANDS.hour, angle: ((HANDS.time.hour + HANDS.time.minute / HANDS.minutes) / HANDS.hours) * turn },
    { length: t.clockRadius * HANDS.minute, angle: (HANDS.time.minute / HANDS.minutes) * turn },
  ]
  for (const hand of hands) {
    builder.solid(new THREE.BoxGeometry(HANDS.width, hand.length, HANDS.depth), colors.clockHands, {
      x: (Math.sin(hand.angle) * hand.length) / 2,
      y: clockY + (Math.cos(hand.angle) * hand.length) / 2,
      z: faceZ + TOWER.faceLift * 2 + HANDS.depth / 2,
      rz: -hand.angle, // 從 12 點往順時針轉
    })
  }
  builder.end()
}

// 山牆上的信封：信封、封口的 V 字（兩條斜線）、紅色封蠟
function addEnvelope(builder, at) {
  const e = ENVELOPE
  const colors = styleConfig.town
  builder.begin(at)
  builder.solid(new THREE.BoxGeometry(e.width, e.height, e.depth), colors.envelope, { z: e.depth / 2 })
  // V 字從信封上面兩角斜到中間
  const flapLength = Math.hypot(e.width / 2, e.height / 2)
  const flapAngle = Math.atan2(e.height / 2, e.width / 2)
  for (const side of [-1, 1]) {
    builder.solid(new THREE.BoxGeometry(flapLength, e.flap, e.flap), colors.iron, {
      x: (side * e.width) / 4,
      y: e.height / 4,
      z: e.depth + e.flap / 2,
      rz: side * flapAngle,
    })
  }
  builder.solid(new THREE.CylinderGeometry(e.seal, e.seal, e.sealDepth, e.sides), colors.waxSeal, {
    z: e.depth + e.sealDepth / 2,
    rx: Math.PI / 2,
  })
  builder.end()
}
