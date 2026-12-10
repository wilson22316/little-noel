// 區域：遊樂園 Twinkle Park（外圈東北，spec 2.2）
// 拐杖糖拱門、鋪面的廣場、中間的聖誕樹（四周一圈路燈拉燈串）、旋轉木馬（會轉、木馬上下）、售票亭和爆米花攤
// 摩天輪是大型地標，從整座島都看得到，另外載入（ferrisWheel.js）；雲霄飛車另外一個區域模組（coaster.js）
// 階段 7：旋轉木馬可以搭（spec 18.4）
import * as THREE from 'three'
import { outerConfig } from '../../config/outer.js'
import { rideConfig } from '../../config/rides.js'
import { styleConfig } from '../../config/style.js'
import { townConfig } from '../../config/town.js'
import { getPlace } from '../../data/places.js'
import { addAwning, addBulbString, createBuilder, fitMovingBounds, mergePainted, paintStripes, placeColliders } from '../buildings/kit.js'
import { addArch, addLampPost, createFirGeometry, firHeight, firOutline } from '../buildings/outdoor.js'
import { groundHeight } from '../ground.js'
import { facingToRy, frameToWorld, placeFrame } from '../layout.js'
import { createMaterial, disposeMaterial } from '../materials.js'

const TAU = Math.PI * 2
const PLAZA = { thickness: 0.06, segments: 48 } // 廣場鋪面：厚度、圓的邊數
const TREE = { colliderRadius: 1.1, bulbInset: 0.15, star: 0.45 } // 聖誕樹：碰撞半徑（大小為 1 時）、燈泡貼著樹葉往內一點（公尺）、樹頂星星的大小
const LAMP_STRING_DROP = 0.5 // 燈串掛在路燈燈罩下面多少
const CAROUSEL = {
  segments: 32,
  rim: 0.25, // 平台邊緣的金邊高度
  rimOut: 0.03, // 金邊比平台大一點，才不會和平台的側面重疊閃爍
  pole: 0.12, // 中間的柱子半徑
  horsePole: 0.035,
  horseRing: 0.68, // 木馬在平台半徑的哪裡（比例）
  overhang: 0.4, // 頂棚比平台大多少
  valance: 0.45, // 頂棚邊緣的垂邊高度
  stripes: 12, // 頂棚的條紋數
  stripeSegments: 4, // 每條條紋分幾段（條紋邊緣才會整齊）
  finial: 0.3, // 頂端的金球
  horseHeight: 1.0, // 木馬（腳底）離平台多高
}
// 木馬的零件（公尺，原點在馬身下方、面向 +Z）；乘上每匹馬自己的顏色（instanceColor），所以鞍和鬃毛畫成淺色系也看得出來
const HORSE = {
  body: { radius: 0.24, length: 0.7 },
  neck: { width: 0.18, height: 0.5, depth: 0.22, y: 0.3, z: 0.38, tilt: -0.5 },
  head: { width: 0.18, height: 0.2, depth: 0.42, y: 0.55, z: 0.58 },
  leg: { width: 0.08, height: 0.5, x: 0.12, z: 0.32, tilt: 0.45 },
  tail: { width: 0.07, height: 0.42, depth: 0.07, y: -0.05, z: -0.52, tilt: 0.5 },
  saddle: { width: 0.5, height: 0.06, depth: 0.42, y: 0.25 },
  segments: { cap: 4, radial: 10 },
}
const BOOTH = { roof: 0.2, snow: 0.1, counter: 0.9, window: 0.9, recess: 0.3, awningDepth: 1.0, awningTilt: 0.35, stripes: 6, signWidth: 2.4, signHeight: 0.6 } // 攤位：屋頂與積雪厚度、櫃台高度、窗口高度與往內凹多深、遮陽棚、招牌
const GLASS_LIFT = 0.01 // 窗戶浮在牆面前一點點，避免閃爍

export function createZone() {
  const place = getPlace('park')
  const p = outerConfig.park
  const colors = styleConfig.outer
  const frame = placeFrame(place)
  const ground = (x, z) => {
    const w = frameToWorld(frame, x, z)
    return groundHeight(w.x, w.z)
  }

  const builder = createBuilder()
  const colliders = []
  colliders.push(...addArch(builder, place.name, { style: 'candy', at: { z: p.arch.z } }))

  // 廣場鋪面（空地是平地）
  builder.solid(new THREE.CylinderGeometry(p.plaza.radius, p.plaza.radius, PLAZA.thickness, PLAZA.segments), colors.parkPlaza, {
    x: p.plaza.x,
    y: ground(p.plaza.x, p.plaza.z) + PLAZA.thickness / 2,
    z: p.plaza.z,
  })

  colliders.push(addTree(builder, p.tree, ground(p.tree.x, p.tree.z)))
  colliders.push(...addLampRing(builder, p))
  p.booths.forEach((booth, i) => colliders.push(addBooth(builder, booth, place.signs[booth.sign], colors.boothStripes[i % colors.boothStripes.length])))

  const carousel = createCarousel(p.carousel)
  carousel.object.position.set(p.carousel.x, ground(p.carousel.x, p.carousel.z), p.carousel.z)
  colliders.push({ type: 'circle', x: p.carousel.x, z: p.carousel.z, r: p.carousel.radius })
  const ride = createCarouselRide(carousel, p, frame)

  const built = builder.build()
  const local = new THREE.Group()
  local.position.set(frame.x, 0, frame.z)
  local.rotation.y = frame.ry
  local.add(built.object, carousel.object)

  return {
    object: local,
    colliders: placeColliders(colliders, frame),
    rides: [ride],
    update(dt, elapsed) {
      carousel.update(elapsed)
      if (carousel.horse >= 0) ride.rideTime += dt
    },
    dispose() {
      built.dispose()
      carousel.dispose()
    },
  }
}

// 廣場中間的聖誕樹：小聖誕樹放大，燈泡繞著樹螺旋往上，樹頂一顆會亮的星星
function addTree(builder, t, y) {
  const scale = t.height / firHeight()
  builder.solid(createFirGeometry(), null, { x: t.x, y, z: t.z, sx: scale, sy: scale, sz: scale })
  const colors = styleConfig.town.bulbs
  const outline = firOutline()
  for (let i = 0; i < t.bulbs; i++) {
    const f = i / t.bulbs // 從最下層樹葉往上到樹頂，沿著圓錐的外緣
    const a = f * t.turns * TAU
    const r = Math.max(0, outline.radius * scale * (1 - f) - TREE.bulbInset)
    const height = (outline.base + (outline.top - outline.base) * f) * scale
    builder.bulb(t.x + Math.sin(a) * r, y + height, t.z + Math.cos(a) * r, colors[i % colors.length])
  }
  builder.lamp(new THREE.OctahedronGeometry(TREE.star), { x: t.x, y: y + t.height + TREE.star, z: t.z })
  return { type: 'circle', x: t.x, z: t.z, r: TREE.colliderRadius * scale }
}

// 搭旋轉木馬（spec 18.4）：上車處在平台朝廣場中間的那一邊；坐上那時離上車處最近的木馬，轉 turns 圈
function createCarouselRide(carousel, p, frame) {
  const r = rideConfig.carousel
  const c = p.carousel
  const toPlaza = new THREE.Vector2(p.plaza.x - c.x, p.plaza.z - c.z).normalize()
  const reach = c.radius + r.boardOut
  const board = frameToWorld(frame, c.x + toPlaza.x * reach, c.z + toPlaza.y * reach)
  const center = frameToWorld(frame, c.x, c.z)
  const spot = new THREE.Vector3()
  const ride = {
    id: 'carousel',
    kind: 'rideCarousel',
    board: { x: board.x, z: board.z, heading: Math.atan2(center.x - board.x, board.z - center.z) }, // 面向旋轉木馬
    rideTime: 0,
    begin() {
      let best = Infinity
      for (let i = 0; i < c.horses; i++) {
        carousel.place(i, spot)
        const d = Math.hypot(spot.x - board.x, spot.z - board.z)
        if (d < best) {
          best = d
          carousel.horse = i
        }
      }
      ride.rideTime = 0
    },
    seat(out) {
      return carousel.seat(out)
    },
    get done() {
      return ride.rideTime >= (r.turns * TAU) / c.speed
    },
    end() {
      carousel.horse = -1
    },
  }
  return ride
}

// 聖誕樹四周一圈路燈，燈串從一盞拉到下一盞（繞一圈）
function addLampRing(builder, p) {
  const ring = p.lampRing
  const top = townConfig.streetLights.height - LAMP_STRING_DROP
  const spots = []
  for (let i = 0; i < ring.count; i++) {
    const a = ((i + 1 / 2) / ring.count) * TAU // 錯開正前方，入口的路才不會被路燈擋住
    spots.push({ x: p.tree.x + Math.sin(a) * ring.radius, z: p.tree.z + Math.cos(a) * ring.radius })
  }
  spots.forEach((from, i) => {
    const to = spots[(i + 1) % spots.length]
    addBulbString(builder, { x: from.x, y: top, z: from.z }, { x: to.x, y: top, z: to.z }, ring.sag)
  })
  return spots.map((spot) => addLampPost(builder, spot.x, spot.z))
}

// 攤位（售票亭、爆米花）：小木屋＋窗口櫃台＋條紋遮陽棚＋招牌，正面朝 facing
function addBooth(builder, booth, text, stripes) {
  const b = outerConfig.park.booth
  const colors = styleConfig.outer
  const at = { x: booth.x, z: booth.z, ry: facingToRy(booth.facing) }
  const front = b.depth / 2
  const wallTop = BOOTH.counter + BOOTH.window
  const roofTop = b.height + BOOTH.roof + BOOTH.snow
  builder.begin(at)
  // 下面是櫃台、上面是牆，中間的窗口往內凹（夜晚會亮）
  builder.solid(new THREE.BoxGeometry(b.width, BOOTH.counter, b.depth), colors.booth, { y: BOOTH.counter / 2 })
  builder.solid(new THREE.BoxGeometry(b.width, b.height - wallTop, b.depth), colors.booth, { y: (wallTop + b.height) / 2 })
  builder.solid(new THREE.BoxGeometry(b.width, BOOTH.window, b.depth - BOOTH.recess), colors.booth, { y: BOOTH.counter + BOOTH.window / 2, z: -BOOTH.recess / 2 })
  builder.window(new THREE.PlaneGeometry(b.width - BOOTH.recess, BOOTH.window), { y: BOOTH.counter + BOOTH.window / 2, z: front - BOOTH.recess + GLASS_LIFT })
  builder.solid(new THREE.BoxGeometry(b.width + BOOTH.roof, BOOTH.roof, b.depth + BOOTH.roof), colors.darkWood, { y: b.height + BOOTH.roof / 2 })
  builder.solid(new THREE.BoxGeometry(b.width + BOOTH.roof, BOOTH.snow, b.depth + BOOTH.roof), styleConfig.snowColor, { y: roofTop - BOOTH.snow / 2 })
  addAwning(
    builder,
    { width: b.width, depth: BOOTH.awningDepth, stripes: BOOTH.stripes, colors: stripes, tilt: BOOTH.awningTilt },
    { y: wallTop, z: front },
  )
  builder.sign(text, { width: BOOTH.signWidth, height: BOOTH.signHeight }, { y: roofTop + BOOTH.signHeight / 2, z: 0 })
  builder.end()
  return { type: 'box', x: booth.x, z: booth.z, halfWidth: b.width / 2, halfDepth: b.depth / 2, rotation: at.ry }
}

// 旋轉木馬：平台、柱子、條紋頂棚、燈泡跟著整組一起轉；木馬（InstancedMesh）各自上下
function createCarousel(c) {
  const colors = styleConfig.outer
  const spin = new THREE.Group() // 整組轉的部分
  const builder = createBuilder()
  const seg = CAROUSEL.segments
  const canopyRadius = c.radius + CAROUSEL.overhang
  builder.solid(new THREE.CylinderGeometry(c.radius, c.radius, c.platform, seg), colors.carouselBase, { y: c.platform / 2 })
  const rim = c.radius + CAROUSEL.rimOut
  builder.solid(new THREE.CylinderGeometry(rim, rim, CAROUSEL.rim, seg, 1, true), colors.carouselGold, { y: c.platform - CAROUSEL.rim / 2 })
  builder.solid(new THREE.CylinderGeometry(CAROUSEL.pole, CAROUSEL.pole, c.canopyHeight, seg / 2), colors.carouselGold, { y: c.canopyHeight / 2 })
  const stripeSegments = CAROUSEL.stripes * CAROUSEL.stripeSegments
  const stripeOf = (x, _y, z) => (Math.atan2(x, z) / TAU) * CAROUSEL.stripes
  const canopy = paintStripes(new THREE.ConeGeometry(canopyRadius, c.canopyRise, stripeSegments, 1), colors.canopyStripes, stripeOf)
  builder.solid(canopy, null, { y: c.canopyHeight + c.canopyRise / 2 })
  const valance = paintStripes(new THREE.CylinderGeometry(canopyRadius, canopyRadius, CAROUSEL.valance, stripeSegments, 1, true), colors.canopyStripes, stripeOf)
  builder.solid(valance, null, { y: c.canopyHeight - CAROUSEL.valance / 2 })
  builder.solid(new THREE.SphereGeometry(CAROUSEL.finial, seg / 2, seg / 4), colors.carouselGold, { y: c.canopyHeight + c.canopyRise + CAROUSEL.finial / 2 })
  const ring = c.radius * CAROUSEL.horseRing
  for (let i = 0; i < c.horses; i++) {
    const a = (i / c.horses) * TAU
    builder.solid(new THREE.CylinderGeometry(CAROUSEL.horsePole, CAROUSEL.horsePole, c.canopyHeight - c.platform, seg / 4), colors.carouselGold, {
      x: Math.sin(a) * ring,
      y: (c.canopyHeight + c.platform) / 2,
      z: Math.cos(a) * ring,
    })
  }
  const bulbColors = styleConfig.town.bulbs
  for (let i = 0; i < c.canopyBulbs; i++) {
    const a = (i / c.canopyBulbs) * TAU
    builder.bulb(Math.sin(a) * canopyRadius, c.canopyHeight - CAROUSEL.valance, Math.cos(a) * canopyRadius, bulbColors[i % bulbColors.length])
  }
  const built = builder.build()
  spin.add(built.object)

  const geometry = createHorseGeometry()
  const material = createMaterial({ vertexColors: true })
  const horses = new THREE.InstancedMesh(geometry, material, c.horses)
  horses.castShadow = true
  const tint = new THREE.Color()
  for (let i = 0; i < c.horses; i++) horses.setColorAt(i, tint.set(colors.horses[i % colors.horses.length]))
  spin.add(horses)

  const dummy = new THREE.Object3D()
  let time = 0
  // 第 i 匹木馬的位置與面向（轉盤自己的座標）
  function poseHorse(target, i) {
    const a = (i / c.horses) * TAU
    const bob = Math.sin(time * c.bobSpeed + a * 2) * c.bob // 相鄰的木馬一上一下
    target.position.set(Math.sin(a) * ring, c.platform + CAROUSEL.horseHeight + bob, Math.cos(a) * ring)
    target.rotation.set(0, a + Math.PI / 2, 0) // 面向轉動的方向
  }
  function update(elapsed) {
    time = elapsed
    spin.rotation.y = elapsed * c.speed
    for (let i = 0; i < c.horses; i++) {
      poseHorse(dummy, i)
      dummy.updateMatrix()
      horses.setMatrixAt(i, dummy.matrix)
    }
    horses.instanceMatrix.needsUpdate = true
  }
  update(0)
  fitMovingBounds(horses, c.bob) // 木馬上下動：包圍球放大上下的幅度

  // 搭乘（spec 18.4）：座位跟著木馬（眼睛在馬鞍上面、柱子後面）
  const seatAnchor = new THREE.Object3D()
  const eye = new THREE.Object3D()
  const e = rideConfig.carousel.eye
  eye.position.set(0, e.y, e.z)
  seatAnchor.add(eye)
  spin.add(seatAnchor)
  const forward = new THREE.Vector3()

  return {
    object: spin,
    update,
    horse: -1, // 搭的是第幾匹（沒人搭是 -1）
    /** 第 i 匹木馬現在的世界座標 */
    place(i, out) {
      poseHorse(seatAnchor, i)
      return seatAnchor.getWorldPosition(out)
    },
    /** 搭乘中：眼睛的世界座標、面向（同 rides.js 的 seat） */
    seat(out) {
      poseHorse(seatAnchor, this.horse)
      eye.getWorldPosition(out.position)
      eye.getWorldDirection(forward)
      out.heading = Math.atan2(forward.x, -forward.z)
      out.pitch = 0
      return out
    },
    dispose() {
      built.dispose()
      geometry.dispose()
      disposeMaterial(material)
    },
  }
}

function createHorseGeometry() {
  const { body, neck, head, leg, tail, saddle, segments: seg } = HORSE
  const colors = styleConfig.outer
  const legs = []
  for (const side of [-1, 1]) {
    for (const end of [-1, 1]) {
      legs.push({
        geometry: new THREE.BoxGeometry(leg.width, leg.height, leg.width),
        at: { x: side * leg.x, y: -leg.height / 2, z: end * leg.z, rx: end * leg.tilt }, // 前腳往前、後腳往後伸（奔跑的樣子）
      })
    }
  }
  return mergePainted([
    { geometry: new THREE.CapsuleGeometry(body.radius, body.length, seg.cap, seg.radial), at: { rx: Math.PI / 2 } },
    { geometry: new THREE.BoxGeometry(neck.width, neck.height, neck.depth), at: { y: neck.y, z: neck.z, rx: neck.tilt } },
    { geometry: new THREE.BoxGeometry(head.width, head.height, head.depth), at: { y: head.y, z: head.z } },
    { geometry: new THREE.BoxGeometry(tail.width, tail.height, tail.depth), color: colors.carouselGold, at: { y: tail.y, z: tail.z, rx: tail.tilt } },
    { geometry: new THREE.BoxGeometry(saddle.width, saddle.height, saddle.depth), color: colors.saddle, at: { y: saddle.y } },
    ...legs,
  ])
}
