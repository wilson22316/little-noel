// 小精靈郵局 Elf Post Office 的室內（spec 7）：後牆整面分信格，櫃檯從左牆接到右牆，櫃檯後面是小精靈工作的地方（客人進不去）
// 小精靈：蓋郵戳、分信、抱著包裹走來走去，客人這邊還有一個在矮桌上包禮物；右牆有鐵爐和爐火，右前角有小聖誕樹
// 階段 5 的互動（spec 16，activities/postOffice.js）：左牆的寫信桌寫信、投進 "Letters to Santa" 郵筒；
// 找包禮物的小精靈換上聖誕老人裝、領禮物袋（小精靈會歡呼）
import * as THREE from 'three'
import { activityConfig } from '../../config/activities.js'
import { characterConfig } from '../../config/characters.js'
import { interiorConfig } from '../../config/interiors.js'
import { styleConfig } from '../../config/style.js'
import { townConfig } from '../../config/town.js'
import { worldConfig } from '../../config/world.js'
import { getPlace } from '../../data/places.js'
import { addBulbString, createBuilder } from '../buildings/kit.js'
import { postOfficeWindows } from '../buildings/postOffice.js'
import { createPostOfficeActivities } from '../activities/postOffice.js'
import { createElfModels } from '../characters/elfModel.js'
import { createRandom } from '../noise.js'
import { angleDifference } from '../player/playerController.js'
import { addPendant, addRoom, addTree, createFire, createTwinkle, pick } from './parts.js'

const SEED_OFFSET = 5 // 亂數和其他東西錯開
const HALF = 0.5
// 小精靈面向哪裡（方位角；建築自己的座標，門口是 +Z）
const FACING = { door: Math.PI, back: 0, right: Math.PI / 2, left: -Math.PI / 2 }

const COUNTER_TOP_OVERHANG = 0.05 // 檯面多出來的邊
const LETTER = { width: 0.24, height: 0.16, depth: 0.012, lean: 0.25, inset: 0.08 } // 信封（分信格裡斜靠著、櫃檯上平放）
const STAMP_PAD = { width: 0.22, height: 0.03, depth: 0.15, x: 0.35 } // 櫃檯上的印台（在蓋郵戳的小精靈右手邊）
const STOOL_SIDES = 10
// 鐵爐：爐身、圓頂、爐口、腳（佔爐身半徑的比例）
const STOVE = { sides: 14, dome: 0.5, mouth: { width: 0.7, height: 0.45, depth: 0.2, y: 0.45 }, legCount: 3, legRadius: 0.12, legSpread: 0.6, fireOut: 0.06 }
const GLOW_LIFT = 0.01 // 地上的暖光浮在地板上面一點點
// 寫信桌：桌面、桌腳、紙、墨水瓶、羽毛筆（公尺）
const DESK = { top: 0.05, leg: 0.06, legInset: 0.08 }
const PAPER = { width: 0.21, depth: 0.3, height: 0.004, gap: 0.35, sheets: 3 }
const INKPOT = { radius: 0.045, height: 0.07, sides: 10, z: 0.55 }
const QUILL = { radius: 0.02, length: 0.32, sides: 6, tilt: 0.5 }
// "Letters to Santa" 郵筒：投信口、金邊、上面的小招牌（佔郵筒高度的比例）
const SANTA_BOX = { slot: { width: 0.36, height: 0.05, depth: 0.04, y: 0.8 }, trim: 0.05, sign: { width: 0.9, height: 0.24, lift: 0.08 } }
// 包禮物的矮桌：桌上的禮物、緞帶捲
const GIFT = { size: 0.26, gap: 0.42, ribbon: 0.04 }
const RIBBON_ROLL = { radius: 0.08, width: 0.06, sides: 12, x: 0.6 }

/** @param {object} context 階段 5 的互動要用的東西（activities/activities.js 的 createActivityContext） */
export function createInterior(context) {
  const s = townConfig.postOffice
  const c = interiorConfig.postOffice
  const colors = styleConfig.interiors
  const pc = colors.postOffice
  const random = createRandom(worldConfig.seed + SEED_OFFSET)
  const builder = createBuilder({ bulbRadius: interiorConfig.bulbRadius })

  const { colliders, floors, room } = addRoom(builder, {
    halfWidth: s.width / 2,
    halfDepth: s.depth / 2,
    floor: 0,
    height: c.height,
    wainscot: c.wainscot,
    door: { x: 0, width: s.door.width, height: s.door.height },
    windows: postOfficeWindows(),
    colors: { wallpaper: pc.wallpaper, wainscot: pc.wainscot },
    tile: { x: interiorConfig.tileSize, z: interiorConfig.tileSize },
    floorColor: (i, j) => pick(pc.floor, i + j),
  })

  // 以下的高度都從地板算
  builder.begin({ y: room.floor })

  // 後牆的分信格：背板、直的和橫的隔板，有些格子裡斜靠著信
  const p = c.pigeonholes
  const gridWidth = p.to - p.from
  const gridHeight = p.top - p.bottom
  const cellWidth = gridWidth / p.columns
  const cellHeight = gridHeight / p.rows
  const gridX = (p.from + p.to) / 2
  const gridZ = room.back + p.depth / 2
  builder.solid(new THREE.BoxGeometry(gridWidth, gridHeight, p.board), pc.pigeonholes, {
    x: gridX,
    y: p.bottom + gridHeight / 2,
    z: room.back + interiorConfig.trim.proud + p.board / 2, // 擺在牆上腰線的前面：和腰線同一個平面會閃爍
  })
  for (let i = 0; i <= p.columns; i++) {
    builder.solid(new THREE.BoxGeometry(p.board, gridHeight, p.depth), pc.pigeonholes, { x: p.from + i * cellWidth, y: p.bottom + gridHeight / 2, z: gridZ })
  }
  for (let j = 0; j <= p.rows; j++) {
    builder.solid(new THREE.BoxGeometry(gridWidth, p.board, p.depth), pc.pigeonholes, { x: gridX, y: p.bottom + j * cellHeight, z: gridZ })
  }
  for (let i = 0; i < p.columns; i++) {
    for (let j = 0; j < p.rows; j++) {
      if (random() > p.filled) continue
      builder.solid(new THREE.BoxGeometry(LETTER.width, LETTER.height, LETTER.depth), pick(pc.letters, i + j), {
        x: p.from + (i + HALF) * cellWidth,
        y: p.bottom + j * cellHeight + p.board / 2 + LETTER.height / 2,
        z: room.back + p.depth - LETTER.inset,
        rx: -LETTER.lean, // 往後靠在背板上
      })
    }
  }
  colliders.push({ type: 'box', x: gridX, z: gridZ, halfWidth: gridWidth / 2, halfDepth: p.depth / 2 })
  builder.sign(getPlace('post-office').name, { width: c.sign.width, height: c.sign.height }, { y: c.sign.y, z: room.back })

  // 櫃檯：從左牆接到右牆，檯面上有幾封等著蓋郵戳的信和印台
  const ct = c.counter
  const counterLength = room.maxX - room.minX
  const counterTop = ct.height + ct.top
  builder.solid(new THREE.BoxGeometry(counterLength, ct.height, ct.depth), pc.counter, { y: ct.height / 2, z: ct.z })
  builder.solid(new THREE.BoxGeometry(counterLength, ct.top, ct.depth + COUNTER_TOP_OVERHANG), pc.counterTop, {
    y: ct.height + ct.top / 2,
    z: ct.z,
  })
  const stamper = c.elves.stamp
  for (let k = 0; k < c.stamps; k++) {
    // 信放在蓋郵戳的小精靈左手邊、印台在右手邊
    builder.solid(new THREE.BoxGeometry(LETTER.width, LETTER.depth, LETTER.height), pick(pc.letters, k), {
      x: stamper.x - (k + 1) * LETTER.width,
      y: counterTop + LETTER.depth / 2,
      z: ct.z,
      ry: (random() - HALF) * LETTER.lean,
    })
  }
  builder.solid(new THREE.BoxGeometry(STAMP_PAD.width, STAMP_PAD.height, STAMP_PAD.depth), pc.stamp, {
    x: stamper.x + STAMP_PAD.x,
    y: counterTop + STAMP_PAD.height / 2,
    z: ct.z - ct.depth / 4,
  })
  colliders.push({ type: 'box', x: 0, z: ct.z, halfWidth: counterLength / 2, halfDepth: ct.depth / 2 })

  // 櫃檯後面墊高的地板、蓋郵戳和分信的小精靈站的凳子
  const stageDepth = ct.z - ct.depth / 2 - room.back
  builder.solid(new THREE.BoxGeometry(counterLength, c.stage, stageDepth), colors.wood, {
    y: c.stage / 2,
    z: room.back + stageDepth / 2,
  })
  for (const spot of [c.elves.stamp, c.elves.sort]) {
    builder.solid(new THREE.CylinderGeometry(c.stool.radius, c.stool.radius, c.stool.height, STOOL_SIDES), colors.wood, {
      x: spot.x,
      y: c.stage + c.stool.height / 2,
      z: spot.z,
    })
  }

  // 右牆的鐵爐：爐身、圓頂、爐口（朝屋內）、三隻腳、通到天花板的煙囪管
  const st = c.stove
  const stoveX = room.maxX - st.gap - st.radius
  const bodyBottom = st.legs
  builder.begin({ x: stoveX, z: st.z })
  builder.solid(new THREE.CylinderGeometry(st.radius, st.radius, st.height, STOVE.sides), pc.stove, { y: bodyBottom + st.height / 2 })
  builder.solid(new THREE.SphereGeometry(st.radius, STOVE.sides, STOVE.sides / 2, 0, Math.PI * 2, 0, Math.PI / 2), pc.stove, {
    y: bodyBottom + st.height,
    sy: STOVE.dome,
  })
  builder.solid(new THREE.BoxGeometry(STOVE.mouth.depth, st.height * STOVE.mouth.height, st.radius * STOVE.mouth.width), colors.soot, {
    x: -st.radius,
    y: bodyBottom + st.height * STOVE.mouth.y,
  })
  for (let k = 0; k < STOVE.legCount; k++) {
    const a = (k / STOVE.legCount) * Math.PI * 2
    builder.solid(new THREE.CylinderGeometry(STOVE.legRadius * st.radius, STOVE.legRadius * st.radius, st.legs, STOVE.sides / 2), pc.stove, {
      x: Math.cos(a) * st.radius * STOVE.legSpread,
      y: st.legs / 2,
      z: Math.sin(a) * st.radius * STOVE.legSpread,
    })
  }
  const pipeBottom = bodyBottom + st.height + st.radius * STOVE.dome
  builder.solid(new THREE.CylinderGeometry(st.pipe, st.pipe, c.height - pipeBottom, STOVE.sides / 2), pc.stove, {
    y: (pipeBottom + c.height) / 2,
  })
  builder.end()
  colliders.push({ type: 'circle', x: stoveX, z: st.z, r: st.radius + st.gap / 2 })

  // 右前角的小聖誕樹
  colliders.push(...addTree(builder, c.tree, random))

  // 客人這邊：包禮物的矮桌（桌上的禮物、緞帶捲）
  const wb = c.workbench
  builder.begin({ x: wb.x, z: wb.z })
  builder.solid(new THREE.BoxGeometry(wb.width, wb.height, wb.depth), colors.wood, { y: wb.height / 2 })
  for (let k = 0; k < wb.gifts; k++) {
    const x = (k - (wb.gifts - 1) / 2) * GIFT.gap - GIFT.gap / 2
    builder.solid(new THREE.BoxGeometry(GIFT.size, GIFT.size, GIFT.size), pick(pc.gifts, k), { x, y: wb.height + GIFT.size / 2 })
    builder.solid(new THREE.BoxGeometry(GIFT.size + GIFT.ribbon / 2, GIFT.size + GIFT.ribbon / 2, GIFT.ribbon), pc.ribbon, {
      x,
      y: wb.height + GIFT.size / 2,
    })
  }
  builder.solid(new THREE.CylinderGeometry(RIBBON_ROLL.radius, RIBBON_ROLL.radius, RIBBON_ROLL.width, RIBBON_ROLL.sides), pc.ribbon, {
    x: RIBBON_ROLL.x,
    y: wb.height + RIBBON_ROLL.radius,
    rz: Math.PI / 2,
  })
  builder.end()
  colliders.push({ type: 'box', x: wb.x, z: wb.z, halfWidth: wb.width / 2, halfDepth: wb.depth / 2 })

  // 階段 5：左牆的寫信桌（紙、墨水瓶、羽毛筆）和 "Letters to Santa" 郵筒
  const r = c.reserved
  const desk = r.letterDesk
  const deskX = room.minX + desk.width / 2
  builder.begin({ x: deskX, z: desk.z })
  builder.solid(new THREE.BoxGeometry(desk.width, DESK.top, desk.length), colors.wood, { y: desk.height - DESK.top / 2 })
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      builder.solid(new THREE.BoxGeometry(DESK.leg, desk.height - DESK.top, DESK.leg), colors.darkWood, {
        x: sx * (desk.width / 2 - DESK.legInset),
        y: (desk.height - DESK.top) / 2,
        z: sz * (desk.length / 2 - DESK.legInset),
      })
    }
  }
  for (let k = 0; k < PAPER.sheets; k++) {
    builder.solid(new THREE.BoxGeometry(PAPER.width, PAPER.height, PAPER.depth), pc.paper, {
      y: desk.height + PAPER.height / 2,
      z: (k - (PAPER.sheets - 1) / 2) * PAPER.gap,
    })
  }
  builder.solid(new THREE.CylinderGeometry(INKPOT.radius, INKPOT.radius, INKPOT.height, INKPOT.sides), pc.ink, {
    y: desk.height + INKPOT.height / 2,
    z: INKPOT.z,
  })
  builder.solid(new THREE.ConeGeometry(QUILL.radius, QUILL.length, QUILL.sides), pc.quill, {
    y: desk.height + INKPOT.height + QUILL.length / 2,
    z: INKPOT.z,
    rx: QUILL.tilt,
  })
  builder.end()
  colliders.push({ type: 'box', x: deskX, z: desk.z, halfWidth: desk.width / 2, halfDepth: desk.length / 2 })

  const box = r.santaMailbox
  const boxX = room.minX + box.depth / 2
  builder.begin({ x: boxX, z: box.z })
  builder.solid(new THREE.BoxGeometry(box.depth, box.height, box.width), pc.santaMailbox, { y: box.height / 2 })
  builder.solid(new THREE.BoxGeometry(box.depth + SANTA_BOX.trim, SANTA_BOX.trim, box.width + SANTA_BOX.trim), pc.santaTrim, {
    y: box.height,
  })
  const slotY = box.height * SANTA_BOX.slot.y
  builder.solid(new THREE.BoxGeometry(SANTA_BOX.slot.depth, SANTA_BOX.slot.height, SANTA_BOX.slot.width), colors.soot, {
    x: box.depth / 2,
    y: slotY,
  })
  builder.end()
  builder.sign(getPlace('post-office').signs.santaMailbox, { width: SANTA_BOX.sign.width, height: SANTA_BOX.sign.height }, {
    x: boxX,
    y: box.height + SANTA_BOX.trim + SANTA_BOX.sign.lift + SANTA_BOX.sign.height / 2,
    z: box.z,
    ry: Math.PI / 2, // 招牌面朝屋內（+X）
  })
  colliders.push({ type: 'box', x: boxX, z: box.z, halfWidth: box.depth / 2, halfDepth: box.width / 2 })

  // 天花板的燈串（中間往下垂）、櫃檯上方的吊燈
  const ls = c.lightStrings
  const stringY = c.height - ls.drop
  for (let i = 0; i < ls.count; i++) {
    const z = ct.z + ((i + 1) / (ls.count + 1)) * (room.front - ct.z)
    addBulbString(builder, { x: room.minX, y: stringY, z }, { x: room.maxX, y: stringY, z }, ls.sag)
  }
  for (const x of c.lamps.xs) addPendant(builder, { x, z: ct.z, top: c.height, drop: c.lamps.drop, radius: c.lamps.radius })
  builder.end()

  const built = builder.build()
  const twinkle = createTwinkle(built, random)

  // 鐵爐裡的火（爐口朝 -X）
  const fire = createFire({ ...st.flame, glowRadius: st.glowRadius, haloSize: st.haloSize })
  fire.object.position.set(stoveX - st.radius - STOVE.fireOut, room.floor + bodyBottom + st.height * (STOVE.mouth.y - STOVE.mouth.height / 2), st.z)
  fire.object.rotation.y = FACING.left
  fire.glow.position.set(stoveX - st.radius, room.floor + GLOW_LIFT, st.z)

  // 小精靈：客人這邊包禮物的那個有碰撞
  const elves = createElves(room.floor)
  colliders.push({ type: 'circle', x: c.elves.wrap.x, z: c.elves.wrap.z, r: c.elfCollider })

  const floorAt = (spot, lift = 0) => ({ x: spot.x, y: room.floor + lift, z: spot.z })
  // 階段 5 的位置（室內自己的座標）
  const anchors = {
    letterDesk: floorAt({ x: deskX, z: desk.z }, desk.height), // 寫信的地方（桌面中間）
    santaMailbox: floorAt({ x: boxX + box.depth / 2, z: box.z }, slotY), // 郵筒的投信口
    workbench: floorAt({ x: wb.x, z: wb.z }, wb.height), // 包禮物的矮桌（換裝、領禮物袋找這裡的小精靈）
  }
  const activities = createPostOfficeActivities({ anchors, floorY: room.floor, elves, context })

  const group = new THREE.Group()
  group.add(built.object, fire.object, fire.glow, elves.object, activities.object)
  return {
    object: group,
    colliders,
    floors,
    room,
    anchors,
    interactions: activities.interactions,
    update(dt, elapsed, options) {
      twinkle(elapsed)
      fire.update(elapsed)
      elves.update(dt, elapsed)
      activities.update(dt, elapsed, options)
    },
    dispose() {
      built.dispose()
      fire.dispose()
      elves.dispose()
      activities.dispose()
    },
  }
}

// 四個小精靈和他們的工作動作（位置在 interiors.js，動作在 characters.js 的 elf.motion）
// cheer(x, z)：包禮物的小精靈面向 (x, z) 跳起來、舉起雙手（階段 5：寄出信、換裝、領禮物袋；activities.js 的 postOffice.cheer）
function createElves(floorY) {
  const c = interiorConfig.postOffice
  const e = c.elves
  const m = characterConfig.elf.motion
  const ec = characterConfig.elf.colors
  const roles = ['stamp', 'sort', 'carry', 'wrap']
  const index = Object.fromEntries(roles.map((role, i) => [role, i])) // 每個工作是第幾個小精靈
  const models = createElfModels(
    roles.map((role, i) => ({ suit: pick(ec.suits, i), hat: pick(ec.hats, i), carrying: role === 'carry' })),
  )
  const stageY = floorY + c.stage
  const stoolY = stageY + c.stool.height
  const carrier = { x: e.carry.from, direction: 1, wait: 0, heading: FACING.right, walked: 0 }
  const cheering = { time: 0, heading: FACING.door } // 歡呼還剩幾秒、面向哪裡

  function update(dt, elapsed) {
    // 蓋郵戳：右手舉起來、往下蓋
    const stamp = Math.max(0, Math.sin(elapsed * m.stampSpeed))
    models.setPose(index.stamp, { x: e.stamp.x, y: stoolY, z: e.stamp.z, heading: FACING.door, arms: [0, -m.stampRaise * stamp] })
    // 分信：左右手輪流往上伸到格子裡
    const sort = elapsed * m.sortSpeed
    models.setPose(index.sort, {
      x: e.sort.x,
      y: stoolY,
      z: e.sort.z,
      heading: FACING.back,
      arms: [-m.sortRaise * Math.max(0, Math.sin(sort)), -m.sortRaise * Math.max(0, -Math.sin(sort))],
    })
    // 搬包裹：走到一端停一下、轉身走回去
    if (carrier.wait > 0) {
      carrier.wait -= dt
    } else {
      const step = m.walkSpeed * dt
      carrier.x += carrier.direction * step
      carrier.walked += step
      const end = carrier.direction > 0 ? e.carry.to : e.carry.from
      if ((end - carrier.x) * carrier.direction <= 0) {
        carrier.x = end
        carrier.direction = -carrier.direction
        carrier.wait = m.pause
      }
    }
    const target = carrier.direction > 0 ? FACING.right : FACING.left
    const turn = angleDifference(carrier.heading, target)
    carrier.heading += Math.sign(turn) * Math.min(Math.abs(turn), m.turnSpeed * dt) // 停下來的時候轉身
    const walking = carrier.wait <= 0
    const stride = (carrier.walked / m.strideLength) * Math.PI
    models.setPose(index.carry, {
      x: carrier.x,
      y: stageY,
      z: e.carry.z,
      heading: carrier.heading,
      legSwing: walking ? Math.sin(stride) * m.swing : 0,
      bob: walking ? Math.abs(Math.sin(stride)) * m.bob : 0,
      arms: [-m.carryRaise, -m.carryRaise],
    })
    // 包禮物：兩手在桌上前後動；歡呼時面向玩家、跳起來、舉起雙手
    const wrap = elapsed * m.wrapSpeed
    if (cheering.time > 0) {
      const cheer = activityConfig.postOffice.cheer
      cheering.time = Math.max(0, cheering.time - dt)
      const played = cheer.seconds - cheering.time
      models.setPose(index.wrap, {
        x: e.wrap.x,
        y: floorY,
        z: e.wrap.z,
        heading: cheering.heading,
        bob: Math.abs(Math.sin(played * cheer.hopSpeed)) * cheer.hop,
        arms: [-cheer.arms + Math.sin(wrap) * m.wrapWiggle, -cheer.arms - Math.sin(wrap) * m.wrapWiggle],
      })
    } else {
      models.setPose(index.wrap, {
        x: e.wrap.x,
        y: floorY,
        z: e.wrap.z,
        heading: FACING.door,
        arms: [-m.wrapRaise + Math.sin(wrap) * m.wrapWiggle, -m.wrapRaise - Math.sin(wrap) * m.wrapWiggle],
      })
    }
    models.commit()
  }
  update(0, 0)

  return {
    object: models.object,
    update,
    /** 包禮物的小精靈面向 (x, z) 歡呼（方位角：門口 +Z 是 π，所以用 atan2(dx, -dz)） */
    cheer(x, z) {
      cheering.time = activityConfig.postOffice.cheer.seconds
      cheering.heading = Math.atan2(x - e.wrap.x, -(z - e.wrap.z))
    },
    dispose: models.dispose,
  }
}
