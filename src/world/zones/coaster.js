// 區域：遊樂園的雲霄飛車 Reindeer Rush（roadmap 階段 7、spec 18.3）
// 一圈封閉的紅色軌道（爬坡、俯衝、彎道，沒有倒立翻圈）、白色支柱、有屋頂和招牌的車站，一列 cars 節車
// 沒人搭時列車在車站停 idleDwell 秒就出發跑一圈；搭乘時從車站出發，跑一圈回站就自動下來
// 支柱、車站、低的軌道有碰撞，高處的軌道不擋人
// 位置、軌道的點在 outer.js 的 park.coaster；速度在 rides.js 的 coaster；列車外觀在 rides/coasterTrainModel.js
import * as THREE from 'three'
import { outerConfig } from '../../config/outer.js'
import { rideConfig } from '../../config/rides.js'
import { styleConfig } from '../../config/style.js'
import { getPlace } from '../../data/places.js'
import { addRod, createBuilder, placeColliders } from '../buildings/kit.js'
import { groundHeight } from '../ground.js'
import { frameToWorld, placeFrame } from '../layout.js'
import { createCoasterTrainModel } from '../rides/coasterTrainModel.js'

const ARC_DIVISIONS_PER_METER = 8 // 曲線換算長度的精細度（getPointAt 才會等距）
const RAIL_SIDES = 6
const SPINE_SIDES = 8
const SUPPORT_SIDES = 10
const DEGREES_TO_RADIANS = Math.PI / 180
const UP = new THREE.Vector3(0, 1, 0)

export function createZone() {
  const place = getPlace('park')
  const p = outerConfig.park
  const k = p.coaster
  const frame = placeFrame(place)
  const origin = frameToWorld(frame, k.x, k.z)
  const floor = groundHeight(origin.x, origin.z) // 空地是平地：整座雲霄飛車用同一個地面高度

  const track = buildTrack(k)
  const builder = createBuilder()
  addTrack(builder, k, track)
  const colliders = []
  colliders.push(...addSupports(builder, k, track))
  colliders.push(...addLowTrackColliders(k, track))
  colliders.push(addStation(builder, k, place.signs.coaster))
  const built = builder.build()

  const train = createTrain(k, track)
  const local = new THREE.Group()
  local.position.set(frame.x, 0, frame.z)
  local.rotation.y = frame.ry
  const site = new THREE.Group() // 雲霄飛車自己的座標：原點在地面上
  site.position.set(k.x, floor, k.z)
  site.add(built.object, train.object)
  local.add(site)

  // 上車處：車站台階外面，面向車站（雲霄飛車自己的 +X）
  const s = k.station
  const board = frameToWorld(frame, k.x + stationLayout(k).west - s.boardOut, k.z + (s.from + s.to) / 2)
  const ride = {
    id: 'coaster',
    kind: 'rideCoaster',
    board: { x: board.x, z: board.z, heading: Math.PI / 2 - frame.ry }, // 雲霄飛車自己的 +X 換成方位角
    begin: () => train.board(),
    seat: (out) => train.seat(out),
    get done() {
      return train.arrived
    },
    end: () => train.leave(),
  }

  return {
    object: local,
    colliders: placeColliders(colliders.map((c) => ({ ...c, x: c.x + k.x, z: c.z + k.z })), frame),
    rides: [ride],
    update(dt) {
      train.update(dt)
    },
    dispose() {
      built.dispose()
      train.dispose()
    },
  }
}

// 車站那一段軌道的 x（車站沿著雲霄飛車座標的 z 軸，第一個點的 x）
function trackX(k) {
  return k.track[0].x
}

const PLATFORM_GAP = 0.1 // 平台離軌道多遠（車身伸出軌道外面）

// 車站東西向的範圍（雲霄飛車座標的 x）：屋頂東邊、平台的東西兩邊、台階最西邊
function stationLayout(k) {
  const s = k.station
  const x0 = trackX(k)
  const platformEast = x0 - k.gauge / 2 - PLATFORM_GAP
  const platformWest = platformEast - s.platform.width
  return { east: x0 + k.gauge, platformEast, platformWest, west: platformWest - s.steps * s.stepRun }
}

/**
 * 軌道：曲線等距取點，每一點記下位置、方向（前、右、上，已經照彎道傾斜）和列車的速度
 * @returns {{ length: number, step: number, count: number, points: object[], stopIndex: number }}
 */
function buildTrack(k) {
  const r = rideConfig.coaster
  const curve = new THREE.CatmullRomCurve3(
    k.track.map((t) => new THREE.Vector3(t.x, t.h, t.z)),
    true,
    'centripetal',
  )
  const roughLength = curve.getLength()
  curve.arcLengthDivisions = Math.ceil(roughLength * ARC_DIVISIONS_PER_METER)
  curve.updateArcLengths()
  const length = curve.getLength()
  const count = Math.round(length / r.sampleStep)
  const step = length / count
  const points = []
  for (let i = 0; i < count; i++) {
    const u = i / count
    const position = curve.getPointAt(u)
    const forward = curve.getTangentAt(u).normalize()
    points.push({ position, forward, heading: Math.atan2(forward.x, -forward.z), bank: 0 })
  }

  // 停車的位置：離 stop 最近的那一點
  let stopIndex = 0
  points.forEach((pt, i) => {
    const best = points[stopIndex].position
    if (Math.hypot(pt.position.x - k.stop.x, pt.position.z - k.stop.z) < Math.hypot(best.x - k.stop.x, best.z - k.stop.z)) stopIndex = i
  })

  // 速度：從停車的位置往前算一圈（d = 從車站出發走了多遠）
  // 出站慢慢加速到 liftSpeed、鏈條拉到最高點；過了最高點照高度算（扣掉摩擦），回站前煞車
  let crest = stopIndex
  for (let i = 0; i < count; i++) if (points[i].position.y > points[crest].position.y) crest = i
  const crestD = (((crest - stopIndex) % count) + count) % count
  const crestHeight = points[crest].position.y
  const speeds = new Float32Array(count)
  for (let n = 0; n < count; n++) {
    const d = n * step
    const pt = points[(stopIndex + n) % count]
    let v
    if (n <= crestD) {
      v = Math.min(r.liftSpeed, Math.sqrt(2 * r.launchAccel * Math.max(d, step)))
    } else {
      const drop = crestHeight - pt.position.y - r.friction * (d - crestD * step)
      v = Math.max(r.minSpeed, Math.sqrt(Math.max(0, r.liftSpeed ** 2 + 2 * r.gravity * drop)))
    }
    const remaining = length - d
    v = Math.min(v, Math.sqrt(r.creepSpeed ** 2 + 2 * r.brakeDecel * remaining))
    speeds[n] = v
  }

  // 彎道傾斜：照離心力的角度（v² × 曲率 ÷ g）乘上 share，前後平均，最多 max 度；右轉往右傾
  const b = r.bank
  const raw = points.map((pt, i) => {
    const next = points[(i + 1) % count]
    const turn = Math.atan2(Math.sin(next.heading - pt.heading), Math.cos(next.heading - pt.heading)) / step // 每公尺轉多少（右轉為正）
    const v = speeds[(((i - stopIndex) % count) + count) % count]
    return Math.atan((v * v * turn) / r.gravity) * b.share
  })
  const reach = Math.round(b.smooth / step)
  const max = b.max * DEGREES_TO_RADIANS
  points.forEach((pt, i) => {
    let sum = 0
    for (let j = -reach; j <= reach; j++) sum += raw[(i + j + count) % count]
    pt.bank = Math.max(-max, Math.min(max, sum / (reach * 2 + 1)))
  })

  // 每一點的方向：右（水平）、上（垂直於前），再繞著前轉 bank
  for (const pt of points) {
    const right = new THREE.Vector3().crossVectors(pt.forward, UP).normalize()
    const up = new THREE.Vector3().crossVectors(right, pt.forward).normalize()
    const cos = Math.cos(pt.bank)
    const sin = Math.sin(pt.bank)
    pt.right = right.clone().multiplyScalar(cos).addScaledVector(up, -sin)
    pt.up = up.multiplyScalar(cos).addScaledVector(right, sin)
  }
  return { length, step, count, points, stopIndex, speeds }
}

// 兩條軌道、下面的主樑、枕木（全部紅色系，合併進 builder）
function addTrack(builder, k, track) {
  const c = styleConfig.outer
  const offsets = [
    { side: -k.gauge / 2, down: 0, radius: k.rail, sides: RAIL_SIDES },
    { side: k.gauge / 2, down: 0, radius: k.rail, sides: RAIL_SIDES },
    { side: 0, down: k.spine.drop, radius: k.spine.radius, sides: SPINE_SIDES },
  ]
  for (const o of offsets) {
    const path = new THREE.CatmullRomCurve3(
      track.points.map((pt) => pt.position.clone().addScaledVector(pt.right, o.side).addScaledVector(pt.up, -o.down)),
      true,
    )
    builder.solid(new THREE.TubeGeometry(path, track.count, o.radius, o.sides, true), c.coasterTrack)
  }
  // 枕木：橫跨兩條軌道，中間一根短柱接到主樑
  const every = Math.max(1, Math.round(k.tieSpacing / track.step))
  const basis = new THREE.Matrix4()
  const left = new THREE.Vector3()
  for (let i = 0; i < track.count; i += every) {
    const pt = track.points[i]
    basis.makeBasis(left.copy(pt.right).negate(), pt.up, pt.forward) // 右手座標系（左、上、前），網格才不會翻面
    const tie = new THREE.BoxGeometry(k.gauge + k.tie.overhang, k.tie.height, k.tie.depth)
    tie.applyMatrix4(basis.clone().setPosition(pt.position.clone().addScaledVector(pt.up, -k.tie.height)))
    builder.solid(tie, c.coasterTie)
    const web = new THREE.BoxGeometry(k.tie.depth / 2, k.spine.drop, k.tie.depth / 2)
    web.applyMatrix4(basis.clone().setPosition(pt.position.clone().addScaledVector(pt.up, -k.spine.drop / 2)))
    builder.solid(web, c.coasterTie)
  }
}

// 車站那一段（沿著 z 從 from 到 to、x 在軌道附近）：不立支柱、不另外擋（車站自己擋）
function inStation(k, position) {
  const s = k.station
  return position.z <= s.from && position.z >= s.to && Math.abs(position.x - trackX(k)) < k.gauge * 2
}

// 白色支柱：沿著軌道每隔 spacing 公尺，從地面立到主樑下面；回傳碰撞物（雲霄飛車自己的座標）
function addSupports(builder, k, track) {
  const c = styleConfig.outer
  const s = k.support
  const every = Math.max(1, Math.round(s.spacing / track.step))
  const colliders = []
  for (let i = 0; i < track.count; i += every) {
    const pt = track.points[i]
    if (pt.position.y < s.minHeight || inStation(k, pt.position)) continue
    const top = pt.position.clone().addScaledVector(pt.up, -k.spine.drop - k.spine.radius)
    addRod(builder, new THREE.Vector3(top.x, 0, top.z), top, { radius: s.radius, sides: SUPPORT_SIDES }, c.coasterSupport)
    colliders.push({ type: 'circle', x: top.x, z: top.z, r: s.colliderRadius })
  }
  return colliders
}

// 低的軌道（人走不過去）沿著軌道排一串圓形碰撞物；車站那段不用（車站自己擋）
function addLowTrackColliders(k, track) {
  const every = Math.max(1, Math.round(k.lowColliderSpacing / track.step))
  const colliders = []
  for (let i = 0; i < track.count; i += every) {
    const pt = track.points[i].position
    if (pt.y >= k.lowClearance || inStation(k, pt)) continue
    colliders.push({ type: 'circle', x: pt.x, z: pt.z, r: k.lowColliderRadius })
  }
  return colliders
}

// 車站：軌道西邊的平台（往西有台階）、柱子撐起的屋頂（蓋住平台和軌道）、屋頂上朝西的招牌；回傳碰撞物
function addStation(builder, k, text) {
  const c = styleConfig.outer
  const s = k.station
  const { east, platformEast, platformWest, west } = stationLayout(k) // 屋頂蓋到軌道東邊一點
  const length = s.from - s.to
  const midZ = (s.from + s.to) / 2
  // 平台和台階
  builder.solid(new THREE.BoxGeometry(s.platform.width, s.platform.height, length), c.stationPlatform, {
    x: (platformEast + platformWest) / 2,
    y: s.platform.height / 2,
    z: midZ,
  })
  for (let i = 0; i < s.steps; i++) {
    const h = (s.platform.height * (s.steps - i)) / (s.steps + 1)
    builder.solid(new THREE.BoxGeometry(s.stepRun, h, length / 2), c.stationPlatform, {
      x: platformWest - s.stepRun * (i + 1 / 2),
      y: h / 2,
      z: midZ,
    })
  }
  // 柱子：平台西邊、軌道東邊各一排
  const roofY = s.roof.height
  for (const x of [platformWest + s.post, east - s.post]) {
    for (let i = 0; i < s.posts; i++) {
      const z = s.to + (length * i) / (s.posts - 1)
      const zz = Math.max(s.to + s.post, Math.min(s.from - s.post, z))
      builder.solid(new THREE.CylinderGeometry(s.post, s.post, roofY, SUPPORT_SIDES), c.coasterSupport, { x, y: roofY / 2, z: zz })
    }
  }
  // 屋頂、積雪
  const roofWidth = east - platformWest + s.roof.overhang * 2
  const roofX = (east + platformWest) / 2
  builder.solid(new THREE.BoxGeometry(roofWidth, s.roof.thickness, length + s.roof.overhang * 2), c.stationRoof, {
    x: roofX,
    y: roofY + s.roof.thickness / 2,
    z: midZ,
  })
  builder.solid(new THREE.BoxGeometry(roofWidth, s.roof.snow, length + s.roof.overhang * 2), styleConfig.snowColor, {
    x: roofX,
    y: roofY + s.roof.thickness + s.roof.snow / 2,
    z: midZ,
  })
  // 招牌：屋頂西邊的上面，朝西（朝遊樂園中間）
  builder.sign(text, s.sign, {
    x: platformWest - s.roof.overhang + s.roof.thickness,
    y: roofY + s.roof.thickness + s.roof.snow + s.sign.height / 2,
    z: midZ,
    ry: -Math.PI / 2,
  })
  // 碰撞：平台、台階、軌道整段
  return { type: 'box', x: (east + west) / 2, z: midZ, halfWidth: (east - west) / 2, halfDepth: length / 2, rotation: 0 }
}

// 列車：沿著軌道跑（每一節在前一節後面 carSpacing 公尺），在車站停、出發、跑一圈回站
function createTrain(k, track) {
  const r = rideConfig.coaster
  const model = createCoasterTrainModel(k.cars)
  const eye = new THREE.Object3D()
  eye.position.copy(model.seat)
  const lead = new THREE.Object3D() // 第一節車的位置（搭乘時眼睛跟著它）
  lead.add(eye)
  const object = new THREE.Group()
  object.add(model.object, lead)

  const position = new THREE.Vector3()
  const quaternion = new THREE.Quaternion()
  const basis = new THREE.Matrix4()
  const forward = new THREE.Vector3()
  const right = new THREE.Vector3()
  const up = new THREE.Vector3()
  const a = new THREE.Vector3()

  // 軌道上 s 公尺（從第一個點算）的位置和方向，兩點之間內插
  function frameAt(s, outPosition, outQuaternion) {
    const f = ((s % track.length) + track.length) % track.length / track.step
    const i = Math.floor(f) % track.count
    const t = f - Math.floor(f)
    const p0 = track.points[i]
    const p1 = track.points[(i + 1) % track.count]
    outPosition.lerpVectors(p0.position, p1.position, t)
    forward.lerpVectors(p0.forward, p1.forward, t).normalize()
    up.lerpVectors(p0.up, p1.up, t).normalize()
    right.crossVectors(forward, up).normalize()
    up.crossVectors(right, forward)
    a.copy(right).negate() // 外觀的 +X 是左邊
    basis.makeBasis(a, up, forward)
    outQuaternion.setFromRotationMatrix(basis)
  }

  const stopS = track.stopIndex * track.step
  let traveled = 0 // 這一趟從車站出發走了多遠（停在車站是 0）
  let state = 'station'
  let timer = r.idleDwell
  let rider = false
  let arrived = false

  function place() {
    for (let i = 0; i < k.cars; i++) {
      frameAt(stopS + traveled - i * k.carSpacing, position, quaternion)
      model.setCar(i, position, quaternion)
      if (i === 0) {
        lead.position.copy(position)
        lead.quaternion.copy(quaternion)
      }
    }
    model.commit()
  }

  // 包圍球：先把每一節平均放在整條軌道上算，再放回車站
  for (let i = 0; i < k.cars; i++) {
    frameAt((track.length * i) / k.cars, position, quaternion)
    model.setCar(i, position, quaternion)
  }
  model.fitBounds(k.carSpacing * k.cars)
  place()

  return {
    object,
    get arrived() {
      return arrived
    },
    /** 坐上去（畫面全黑時）：列車在跑的話直接回到車站，boardDwell 秒後出發 */
    board() {
      state = 'station'
      traveled = 0
      timer = r.boardDwell
      rider = true
      arrived = false
      place()
    },
    leave() {
      rider = false
      arrived = false
    },
    seat(out) {
      eye.getWorldPosition(out.position)
      eye.getWorldDirection(forward)
      out.heading = Math.atan2(forward.x, -forward.z)
      out.pitch = Math.asin(Math.max(-1, Math.min(1, forward.y)))
      return out
    },
    update(dt) {
      if (state === 'station') {
        if (arrived) return // 搭完一趟：等玩家下來
        timer -= dt
        if (timer <= 0) state = 'running'
        return
      }
      const n = Math.min(track.count - 1, Math.floor(traveled / track.step))
      traveled += track.speeds[n] * dt
      if (traveled >= track.length) {
        traveled = 0
        state = 'station'
        timer = r.idleDwell
        arrived = rider
      }
      place()
    },
    dispose() {
      model.dispose()
    },
  }
}
