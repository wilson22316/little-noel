// 超巨大薑餅屋 The Great Gingerbread House 的室內（spec 7）：整間都是甜點做的
// 後面是餅乾櫃檯（餅乾罐、一盤盤餅乾）和招牌；右牆是巧克力壁爐和爐火，前面鋪一張薄荷糖地毯
// 中間是裝飾餅乾的長桌和軟糖凳子；左前角有聖誕樹、左牆掛著薑餅人；牆角立著拐杖糖，天花板吊著棒棒糖
import * as THREE from 'three'
import { interiorConfig } from '../../config/interiors.js'
import { styleConfig } from '../../config/style.js'
import { townConfig } from '../../config/town.js'
import { worldConfig } from '../../config/world.js'
import { getPlace } from '../../data/places.js'
import { addCandyCane, addGingerbreadMan, addPeppermint, gingerbreadWindows } from '../buildings/gingerbread.js'
import { addBulbString, createBuilder, shade } from '../buildings/kit.js'
import { createRandom } from '../noise.js'
import { addPendant, addRoom, addTree, createFire, createTwinkle, pick } from './parts.js'

const SEED_OFFSET = 6 // 亂數和其他東西錯開
const HALF = 0.5
const FACE_LEFT = -Math.PI / 2 // 轉成面向 -X（右牆上的東西朝房間裡面）
const FACE_RIGHT = Math.PI / 2 // 轉成面向 +X（左牆上的東西朝房間裡面）
const GLOW_LIFT = 0.01 // 地上的暖光浮在地毯上面一點點

// 餅乾櫃檯：檯面多出來的邊、正面一排薄荷糖
const COUNTER = { overhang: 0.06, candies: 5, candyRadius: 0.24, candyThickness: 0.05 }
// 餅乾罐（紅蓋子、上面一顆把手）、盤子和上面排成一圈的餅乾（ring：餅乾在盤子半徑的哪裡）
const JAR = { sides: 14, lidOverhang: 0.03, knob: 0.06, knobSegments: 8 }
const PLATE = { thickness: 0.03, sides: 20, ring: 0.55, cookieThickness: 0.025, cookieSides: 12 }
// 巧克力壁爐：開口裡面的煤灰色（巧克力色的幾倍亮）、背板厚度、爐床、壁爐台邊滴下來的糖霜、台上的軟糖
const FIREPLACE = {
  soot: 0.35,
  inner: 0.15,
  hearth: { depth: 0.5, height: 0.12 },
  drip: { spacing: 0.28, radius: 0.05, min: 0.08, max: 0.22, sides: 6 },
  gumdrops: 3,
  gumdrop: 0.13,
}
const RUG = { thickness: 0.02, segments: 32, lift: 0.005 } // 薄荷糖地毯
// 長桌：桌面厚度、桌腳；桌上兩排待裝飾的餅乾（每片上面一點糖霜）
const TABLE = { top: 0.08, leg: 0.08, legInset: 0.2, legSides: 8 }
const TABLE_COOKIE = { radius: 0.12, thickness: 0.025, icing: 0.08, icingThickness: 0.01, sides: 12, rows: 2 }
const GUMDROP_SEGMENTS = 12
// 吊掛的棒棒糖：糖果厚度、條紋、吊線、下面露出來的棍子
const LOLLIPOP = { thickness: 0.12, slices: 8, segments: 24, string: 0.012, stringSides: 4, stick: 0.03, stickLength: 0.4, stickSides: 6 }
const COOKIE_OUT = 0.08 // 牆上的薑餅人離牆多遠

export function createInterior() {
  const s = townConfig.gingerbread
  const c = interiorConfig.gingerbread
  const town = styleConfig.town
  const gc = styleConfig.interiors.gingerbread
  const random = createRandom(worldConfig.seed + SEED_OFFSET)
  const builder = createBuilder({ bulbRadius: interiorConfig.bulbRadius })

  const { colliders, floors, room } = addRoom(builder, {
    halfWidth: s.width / 2,
    halfDepth: s.depth / 2,
    floor: 0,
    height: c.height,
    wainscot: c.wainscot,
    door: { x: 0, width: s.door.width, height: s.door.height },
    windows: gingerbreadWindows(),
    colors: { wallpaper: gc.wallpaper, wainscot: gc.wainscot, trim: gc.trim, ceiling: gc.ceiling },
    tile: { x: interiorConfig.tileSize, z: interiorConfig.tileSize },
    floorColor: (i, j) => pick(gc.floor, i + j),
  })

  // 以下的高度都從地板算
  builder.begin({ y: room.floor })

  // 後面的餅乾櫃檯：櫃身、糖霜檯面、正面一排薄荷糖；碰撞一路接到後牆（櫃檯後面進不去）
  const ct = c.counter
  const bodyHeight = ct.height // 櫃身；檯面再疊在上面（同郵局、麵包店）
  const counterFront = ct.z + ct.depth / 2
  builder.solid(new THREE.BoxGeometry(ct.length, bodyHeight, ct.depth), gc.counter, { y: bodyHeight / 2, z: ct.z })
  builder.solid(new THREE.BoxGeometry(ct.length + COUNTER.overhang * 2, ct.top, ct.depth + COUNTER.overhang * 2), gc.counterTop, {
    y: bodyHeight + ct.top / 2,
    z: ct.z,
  })
  const counterCandy = { radius: COUNTER.candyRadius, thickness: COUNTER.candyThickness, slices: LOLLIPOP.slices, segments: LOLLIPOP.segments }
  for (let k = 0; k < COUNTER.candies; k++) {
    addPeppermint(builder, counterCandy, {
      x: ((k + HALF) / COUNTER.candies - HALF) * ct.length,
      y: bodyHeight / 2,
      z: counterFront + COUNTER.candyThickness / 2,
      rx: Math.PI / 2,
    })
  }
  colliders.push({ type: 'box', x: 0, z: (room.back + counterFront) / 2, halfWidth: ct.length / 2, halfDepth: (counterFront - room.back) / 2 })

  // 櫃檯上輪流擺餅乾罐和一盤盤的餅乾
  const items = []
  for (let i = 0; i < Math.max(c.jars.count, c.plates.count); i++) {
    if (i < c.jars.count) items.push(addJar)
    if (i < c.plates.count) items.push(addPlate)
  }
  items.forEach((add, k) => add(builder, c, gc, { x: ((k + HALF) / items.length - HALF) * ct.length, y: ct.height + ct.top, z: ct.z }))

  // 後牆的招牌
  builder.sign(getPlace('gingerbread').name, { width: c.sign.width, height: c.sign.height }, { y: c.sign.y, z: room.back })

  // 右牆的巧克力壁爐、前面的薄荷糖地毯
  const fp = c.fireplace
  addFireplace(builder, fp, gc, random, { x: room.maxX, z: fp.z, ry: FACE_LEFT })
  const hearthDepth = fp.depth + FIREPLACE.hearth.depth
  colliders.push({ type: 'box', x: room.maxX - hearthDepth / 2, z: fp.z, halfWidth: hearthDepth / 2, halfDepth: fp.width / 2 })
  const rugX = room.maxX - fp.depth - c.rug.out
  addPeppermint(builder, { radius: c.rug.radius, thickness: RUG.thickness, slices: c.rug.slices, segments: RUG.segments }, {
    x: rugX,
    y: RUG.lift + RUG.thickness / 2,
    z: fp.z,
  })

  // 中間裝飾餅乾的長桌：草莓糖霜桌面、白色桌腳、兩排餅乾、兩邊的軟糖凳子
  const t = c.table
  const st = c.stool
  builder.begin({ x: t.x, z: t.z })
  builder.solid(new THREE.BoxGeometry(t.length, TABLE.top, t.width), gc.table, { y: t.height - TABLE.top / 2 })
  const legHeight = t.height - TABLE.top
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      builder.solid(new THREE.CylinderGeometry(TABLE.leg, TABLE.leg, legHeight, TABLE.legSides), gc.tableLegs, {
        x: sx * (t.length / 2 - TABLE.legInset),
        y: legHeight / 2,
        z: sz * (t.width / 2 - TABLE.legInset),
      })
    }
  }
  const tc = TABLE_COOKIE
  const perRow = Math.ceil(t.cookies / tc.rows)
  for (let i = 0; i < t.cookies; i++) {
    const x = ((Math.floor(i / tc.rows) + HALF) / perRow - HALF) * t.length
    const z = (((i % tc.rows) + HALF) / tc.rows - HALF) * t.width
    builder.solid(new THREE.CylinderGeometry(tc.radius, tc.radius, tc.thickness, tc.sides), pick(gc.cookies, i), { x, y: t.height + tc.thickness / 2, z })
    builder.solid(new THREE.CylinderGeometry(tc.icing, tc.icing, tc.icingThickness, tc.sides), pick(gc.sprinkles, i), {
      x,
      y: t.height + tc.thickness + tc.icingThickness / 2,
      z,
    })
  }
  let n = 0
  for (const side of [-1, 1]) {
    for (let k = 0; k < st.perSide; k++) {
      builder.solid(dome(st.radius), pick(town.gumdrops, n++), {
        x: ((k + HALF) / st.perSide - HALF) * t.length,
        z: side * (t.width / 2 + st.out),
        sy: st.height / st.radius,
      })
    }
  }
  builder.end()
  colliders.push({ type: 'box', x: t.x, z: t.z, halfWidth: t.length / 2, halfDepth: t.width / 2 + st.out + st.radius })

  // 左前角的聖誕樹、牆角的拐杖糖（彎鉤朝房間中間）、左牆上的薑餅人
  colliders.push(...addTree(builder, c.tree, random))
  for (const spot of c.canes.spots) {
    addCandyCane(builder, c.canes, { x: spot.x, z: spot.z, ry: spot.x > 0 ? 0 : Math.PI })
    colliders.push({ type: 'circle', x: spot.x, z: spot.z, r: c.canes.radius })
  }
  for (const z of c.wallCookies.spots) {
    addGingerbreadMan(builder, c.wallCookies.height, { x: room.minX + COOKIE_OUT, y: c.wallCookies.y, z, ry: FACE_RIGHT })
  }

  // 天花板吊下來的棒棒糖：吊線、糖果（各種顏色配白色）、下面露出來的棍子
  const lp = c.lollipops
  const candyY = c.height - lp.drop
  const stringLength = lp.drop - lp.radius
  const stickLength = lp.radius + LOLLIPOP.stickLength
  const candy = { radius: lp.radius, thickness: LOLLIPOP.thickness, slices: LOLLIPOP.slices, segments: LOLLIPOP.segments }
  lp.spots.forEach((spot, i) => {
    builder.solid(new THREE.CylinderGeometry(LOLLIPOP.string, LOLLIPOP.string, stringLength, LOLLIPOP.stringSides), town.icing, {
      x: spot.x,
      y: c.height - stringLength / 2,
      z: spot.z,
    })
    addPeppermint(builder, candy, { x: spot.x, y: candyY, z: spot.z, rx: Math.PI / 2 }, [pick(town.gumdrops, i), town.icing])
    builder.solid(new THREE.CylinderGeometry(LOLLIPOP.stick, LOLLIPOP.stick, stickLength, LOLLIPOP.stickSides), town.icing, {
      x: spot.x,
      y: candyY - stickLength / 2,
      z: spot.z,
    })
  })

  // 天花板的燈串（中間往下垂）、長桌上方的吊燈
  const ls = c.lightStrings
  const stringY = c.height - ls.drop
  for (let i = 0; i < ls.count; i++) {
    const z = room.back + ((i + 1) / (ls.count + 1)) * (room.front - room.back)
    addBulbString(builder, { x: room.minX, y: stringY, z }, { x: room.maxX, y: stringY, z }, ls.sag)
  }
  for (const x of c.lamps.xs) addPendant(builder, { x, z: t.z, top: c.height, drop: c.lamps.drop, radius: c.lamps.radius })
  builder.end()

  const built = builder.build()
  const twinkle = createTwinkle(built, random)

  // 壁爐裡的火（朝 -X）、地上的暖光（浮在地毯上面）
  const fire = createFire({ ...fp.flame, glowRadius: fp.glowRadius, haloSize: fp.haloSize })
  fire.object.position.set(room.maxX - fp.depth / 2, room.floor + FIREPLACE.hearth.height, fp.z)
  fire.object.rotation.y = FACE_LEFT
  fire.glow.position.set(room.maxX - fp.depth, room.floor + RUG.lift + RUG.thickness + GLOW_LIFT, fp.z)

  const group = new THREE.Group()
  group.add(built.object, fire.object, fire.glow)
  return {
    object: group,
    colliders,
    floors,
    room,
    update(dt, elapsed) {
      twinkle(elapsed)
      fire.update(elapsed)
    },
    dispose() {
      built.dispose()
      fire.dispose()
    },
  }
}

// 軟糖的圓頂（底部在原點）
function dome(radius) {
  return new THREE.SphereGeometry(radius, GUMDROP_SEGMENTS, GUMDROP_SEGMENTS / 2, 0, Math.PI * 2, 0, Math.PI / 2)
}

// 餅乾罐：罐身、紅蓋子、把手（at 是罐底）
function addJar(builder, c, gc, at) {
  const j = c.jars
  const lid = j.radius + JAR.lidOverhang
  builder.begin(at)
  builder.solid(new THREE.CylinderGeometry(j.radius, j.radius, j.height, JAR.sides), gc.jar, { y: j.height / 2 })
  builder.solid(new THREE.CylinderGeometry(lid, lid, j.lid, JAR.sides), gc.jarLid, { y: j.height + j.lid / 2 })
  builder.solid(new THREE.SphereGeometry(JAR.knob, JAR.knobSegments, JAR.knobSegments / 2), gc.jarLid, { y: j.height + j.lid })
  builder.end()
}

// 一盤餅乾：白盤子、上面排成一圈的餅乾（at 是盤底）
function addPlate(builder, c, gc, at) {
  const p = c.plates
  builder.begin(at)
  builder.solid(new THREE.CylinderGeometry(p.radius, p.radius, PLATE.thickness, PLATE.sides), gc.plate, { y: PLATE.thickness / 2 })
  for (let i = 0; i < p.cookies; i++) {
    const a = (i / p.cookies) * Math.PI * 2
    builder.solid(new THREE.CylinderGeometry(p.cookie, p.cookie, PLATE.cookieThickness, PLATE.cookieSides), pick(gc.cookies, i), {
      x: Math.cos(a) * p.radius * PLATE.ring,
      y: PLATE.thickness + PLATE.cookieThickness / 2,
      z: Math.sin(a) * p.radius * PLATE.ring,
    })
  }
  builder.end()
}

// 巧克力壁爐（自己的座標：原點在牆面、壁爐中間的地上，+Z 朝房間裡面）
// 兩邊的柱子、開口上面的橫樑、開口裡面的煤灰色背板和爐底、前面的爐床、糖霜壁爐台（邊上往下滴）、台上的軟糖
function addFireplace(builder, fp, gc, random, at) {
  const f = FIREPLACE
  const { width: W, depth: D, height: H, opening: o, mantel: m } = fp
  const pillar = (W - o.width) / 2
  const soot = shade(gc.chocolate, f.soot)
  const icing = styleConfig.town.icing
  builder.begin(at)
  for (const side of [-1, 1]) {
    builder.solid(new THREE.BoxGeometry(pillar, H, D), gc.chocolate, { x: side * (o.width / 2 + pillar / 2), y: H / 2, z: D / 2 })
  }
  builder.solid(new THREE.BoxGeometry(o.width, H - o.height, D), gc.chocolate, { y: o.height + (H - o.height) / 2, z: D / 2 })
  builder.solid(new THREE.BoxGeometry(o.width, o.height, f.inner), soot, { y: o.height / 2, z: f.inner / 2 })
  builder.solid(new THREE.BoxGeometry(o.width, f.hearth.height, D), soot, { y: f.hearth.height / 2, z: D / 2 })
  builder.solid(new THREE.BoxGeometry(W, f.hearth.height, f.hearth.depth), gc.chocolateTrim, {
    y: f.hearth.height / 2,
    z: D + f.hearth.depth / 2,
  })

  const shelfWidth = W + m.overhang * 2
  const shelfDepth = D + m.overhang
  builder.solid(new THREE.BoxGeometry(shelfWidth, m.height, shelfDepth), icing, { y: H + m.height / 2, z: shelfDepth / 2 })
  const drips = Math.floor(shelfWidth / f.drip.spacing)
  for (let i = 0; i < drips; i++) {
    const length = m.height + f.drip.min + random() * (f.drip.max - f.drip.min) // 從台面往下垂過台子的厚度
    builder.solid(new THREE.CapsuleGeometry(f.drip.radius, length, 2, f.drip.sides), icing, {
      x: (i + HALF - drips / 2) * f.drip.spacing,
      y: H + m.height - length / 2,
      z: shelfDepth - f.drip.radius,
    })
  }
  for (let i = 0; i < f.gumdrops; i++) {
    builder.solid(dome(f.gumdrop), pick(styleConfig.town.gumdrops, i), {
      x: ((i + HALF) / f.gumdrops - HALF) * W,
      y: H + m.height,
      z: shelfDepth / 2,
    })
  }
  builder.end()
}
