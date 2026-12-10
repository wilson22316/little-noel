// 聖誕老人雪橇的外觀（傳送動畫，spec 5）：紅色雪橇身、金色滑板、前面一盞燈、兩隻在空中奔跑的馴鹿，聖誕老人坐在上面揮手
// 之後可以整個換成 Blender 模型（roadmap 階段 6）；飛行路線由 arrival.js 控制 object 的位置和方向
// 介面：createSleighModel({ santa }) → { object（原點在滑板底部中間、正面朝 +Z）, cargo（放禮物袋的位置，自己的座標）,
//   seat（座位上坐的位置，自己的座標）, update(elapsed, intensity), dispose() }
// 飛天馴鹿雪橇（交通工具，階段 4）也用這個外觀：santa: false 時座位空著給玩家坐，韁繩綁在前面的擋板上
import * as THREE from 'three'
import { rideConfig } from '../../config/rides.js'
import { teleportConfig } from '../../config/teleport.js'
import { createBuilder } from '../buildings/kit.js'
import { createSantaModel } from '../characters/santaModel.js'

const HALF = 0.5
const UP = new THREE.Vector3(0, 1, 0)

// 雪橇身的側面輪廓：z 從雪橇身中間算（佔長度的比例，往前為正）、y 佔高度的比例
// ['move'|'line', z, y] 或 ['curve', 控制點 z, y, 終點 z, y]
const OUTLINE = [
  ['move', -0.5, 0],
  ['line', 0.42, 0],
  ['curve', 0.55, 0, 0.54, 0.45], // 前面往上彎
  ['curve', 0.52, 0.82, 0.6, 0.8], // 前端往外捲
  ['curve', 0.56, 0.98, 0.47, 0.7],
  ['line', 0.33, 0.5], // 前面的擋板往下到座位
  ['line', -0.09, 0.42], // 座位
  ['curve', -0.12, 0.95, -0.17, 1], // 椅背
  ['line', -0.22, 0.35], // 椅背後面放袋子
  ['line', -0.46, 0.35],
  ['curve', -0.52, 0.5, -0.54, 0.8], // 後面翹起來
  ['line', -0.51, 0.82],
  ['curve', -0.49, 0.2, -0.5, 0],
]
const SEAT_LEVEL = 0.42 // 座位的高度（同 OUTLINE，佔高度的比例）
const DASH = { z: 0.45, y: 0.75 } // 前面擋板上放燈的地方（z 佔長度、y 佔高度的比例）

// 滑板：end 是前端（1）或後端（-1），再往前 curl 倍的捲曲大小；y 是捲曲大小的倍數
const RUNNER_PATH = [
  { end: -1, curl: -0.3, y: 0.6 },
  { end: -1, curl: 0.2, y: 0 },
  { end: 1, curl: 0, y: 0 },
  { end: 1, curl: 1, y: 0.7 },
  { end: 1, curl: 0.75, y: 1.7 },
  { end: 1, curl: 0.2, y: 1.5 },
]
const RUNNER = { inset: 0.12, segments: 48, sides: 6, struts: [-0.3, 0, 0.3], strut: 0.07 } // 離側邊多遠；支架的位置（佔長度的比例）和粗細
const BODY_TRIM = { height: 0.12, proud: 0.02 } // 雪橇身底部的金邊
const SWIRL = { radius: 0.28, tube: 0.035, z: 0.15, y: 0.55, segments: 20 } // 側面的金色圓圈（z、y 佔長度、高度的比例）
const SEAT = { from: -0.3, to: 0.42, height: 0.12, inset: 0.08 } // 座墊（z 的範圍，公尺）
const LANTERN = { size: 0.16, height: 0.22, post: 0.025, postHeight: 0.35, halo: 1.8, sides: 6 } // 前面的燈
const SHAFT = { radius: 0.03, sides: 6, y: 0.75, meet: 0.25 } // 拉馴鹿的桿子：離滑板多高、在馴鹿之間的哪裡會合（佔間距的比例）
const REIN = { radius: 0.012, sides: 4 }
const DEER_LIFT = 0.2 // 馴鹿身體比桿子高多少（佔身長的比例）

// 馴鹿（以身長 1.5 公尺為準，最後乘上 length / DEER_SIZE）：原點在身體中間、面向 +Z
// shape：sphere（r）、capsule（r、length 是全長）、cone（r、length）、cylinder（r、length）；mirror：左右各一個
const DEER_SIZE = 1.5
const DEER_SEGMENTS = 12
const DEER_HEAD = { y: 0.55, z: 0.72 } // 頭的位置（韁繩拉到這裡）
const DEER_PARTS = [
  { shape: 'capsule', r: 0.28, length: 1.1, color: 'fur', at: { rx: Math.PI / 2 } }, // 身體
  { shape: 'sphere', r: 0.22, color: 'belly', at: { y: -0.08, z: 0.3, sy: 0.8 } }, // 胸口
  { shape: 'capsule', r: 0.13, length: 0.55, color: 'fur', at: { y: 0.3, z: 0.52, rx: 0.6 } }, // 脖子
  { shape: 'sphere', r: 0.18, color: 'fur', at: DEER_HEAD }, // 頭
  { shape: 'capsule', r: 0.1, length: 0.3, color: 'belly', at: { y: 0.5, z: 0.86, rx: 1.87 } }, // 嘴巴
  { shape: 'sphere', r: 0.05, color: 'nose', at: { y: 0.47, z: 1.0 } }, // 鼻子
  { shape: 'sphere', r: 0.025, color: 'nose', mirror: true, at: { x: 0.1, y: 0.62, z: 0.84 } }, // 眼睛
  { shape: 'cone', r: 0.05, length: 0.16, color: 'fur', mirror: true, at: { x: 0.17, y: 0.66, z: 0.66, rz: -1.1 } }, // 耳朵
  { shape: 'cylinder', r: 0.028, length: 0.45, color: 'antler', mirror: true, at: { x: 0.1, y: 0.88, z: 0.62, rx: -0.35, rz: -0.35 } }, // 鹿角
  { shape: 'cylinder', r: 0.02, length: 0.2, color: 'antler', mirror: true, at: { x: 0.17, y: 1.0, z: 0.68, rx: 0.7, rz: -0.3 } }, // 鹿角分岔
  { shape: 'cylinder', r: 0.02, length: 0.2, color: 'antler', mirror: true, at: { x: 0.22, y: 1.05, z: 0.5, rz: -0.9 } },
  { shape: 'capsule', r: 0.06, length: 0.65, color: 'fur', mirror: true, at: { x: 0.14, y: -0.3, z: 0.55, rx: -0.9 } }, // 前腳往前伸
  { shape: 'capsule', r: 0.06, length: 0.65, color: 'fur', mirror: true, at: { x: 0.14, y: -0.3, z: -0.55, rx: 0.9 } }, // 後腳往後蹬
  { shape: 'sphere', r: 0.09, color: 'belly', at: { y: 0.12, z: -0.62 } }, // 尾巴
  { shape: 'torus', r: 0.17, tube: 0.04, color: 'harness', at: { y: 0.24, z: 0.47, rx: 2.17 } }, // 頸圈
  { shape: 'sphere', r: 0.04, color: 'bells', at: { x: -0.12, y: 0.12, z: 0.6 } }, // 鈴鐺
  { shape: 'sphere', r: 0.04, color: 'bells', at: { y: 0.12, z: 0.6 } },
  { shape: 'sphere', r: 0.04, color: 'bells', at: { x: 0.12, y: 0.12, z: 0.6 } },
]

/**
 * @param {object} [options]
 * @param {boolean} [options.santa] 座位上有沒有聖誕老人
 */
export function createSleighModel({ santa: withSanta = true } = {}) {
  const s = teleportConfig.sleigh
  const c = s.colors
  const L = s.length
  const W = s.width
  const builder = createBuilder()

  // 雪橇身：側面輪廓往左右擠出來；底部一圈金邊、兩側金色圓圈、座墊
  const body = new THREE.ExtrudeGeometry(outlineShape(L, s.height), { depth: W, bevelEnabled: false })
  body.rotateY(-Math.PI / 2).translate(W / 2, 0, 0) // 輪廓的 x（前後）轉到 z，擠出的方向轉到 x，再移回中間
  builder.solid(body, c.body, { y: s.bodyLift })
  builder.solid(new THREE.BoxGeometry(W + BODY_TRIM.proud * 2, BODY_TRIM.height, L - BODY_TRIM.proud), c.trim, {
    y: s.bodyLift + BODY_TRIM.height / 2,
  })
  for (const side of [-1, 1]) {
    builder.solid(new THREE.TorusGeometry(SWIRL.radius, SWIRL.tube, SWIRL.segments / 4, SWIRL.segments), c.trim, {
      x: side * (W / 2 + SWIRL.tube),
      y: s.bodyLift + s.height * SWIRL.y,
      z: L * SWIRL.z,
      ry: Math.PI / 2,
    })
  }
  const seatY = s.bodyLift + s.height * SEAT_LEVEL
  builder.solid(new THREE.BoxGeometry(W - SEAT.inset * 2, SEAT.height, SEAT.to - SEAT.from), c.seat, {
    y: seatY + SEAT.height / 2,
    z: (SEAT.from + SEAT.to) / 2,
  })

  // 金色滑板：底下一條直的，前端往上捲起來；中間用支架接到雪橇身
  const runnerX = W / 2 - RUNNER.inset
  const curl = s.runner.curl
  for (const side of [-1, 1]) {
    const x = side * runnerX
    const path = new THREE.CatmullRomCurve3(RUNNER_PATH.map((p) => new THREE.Vector3(x, p.y * curl, (p.end * L) / 2 + p.curl * curl)))
    builder.solid(new THREE.TubeGeometry(path, RUNNER.segments, s.runner.radius, RUNNER.sides), c.runner)
    for (const at of RUNNER.struts) {
      builder.solid(new THREE.BoxGeometry(RUNNER.strut, s.bodyLift, RUNNER.strut), c.runner, { x, y: s.bodyLift / 2, z: at * L })
    }
  }

  // 前面的燈（夜晚亮起、有光暈）
  const lanternZ = L * DASH.z
  const lanternY = s.bodyLift + s.height * DASH.y + LANTERN.postHeight
  builder.solid(new THREE.CylinderGeometry(LANTERN.post, LANTERN.post, LANTERN.postHeight, LANTERN.sides), c.trim, {
    y: lanternY - LANTERN.postHeight / 2,
    z: lanternZ,
  })
  builder.lamp(new THREE.BoxGeometry(LANTERN.size, LANTERN.height, LANTERN.size), { y: lanternY + LANTERN.height / 2, z: lanternZ })
  builder.halo(0, lanternY + LANTERN.height / 2, lanternZ, LANTERN.halo)

  // 馴鹿的位置；拉馴鹿的兩根桿子、聖誕老人手上的韁繩
  const r = s.reindeer
  const n = rideConfig.clicks.reindeer
  const k = r.length / DEER_SIZE
  const deerZ = L / 2 + r.ahead + r.length / 2
  const deerSpots = Array.from({ length: r.count }, (_, i) => ({
    x: (i - (r.count - 1) / 2) * r.spacing,
    y: SHAFT.y + r.length * DEER_LIFT,
    z: deerZ,
  }))
  for (const side of [-1, 1]) {
    addRod(builder, new THREE.Vector3(side * runnerX, SHAFT.y, L / 2), new THREE.Vector3(side * r.spacing * SHAFT.meet, SHAFT.y, deerZ), SHAFT, c.trim)
  }
  const santa = withSanta ? createSantaModel() : null
  const seat = new THREE.Vector3(0, seatY + SEAT.height, s.seat.z)
  santa?.object.position.copy(seat)
  // 韁繩：聖誕老人的手上；沒有聖誕老人時綁在前面的擋板上
  const hand = santa ? santa.reinsHand.clone().add(seat) : new THREE.Vector3(0, s.bodyLift + s.height * DASH.y, L * DASH.z)
  for (const spot of deerSpots) {
    addRod(builder, hand, new THREE.Vector3(spot.x, spot.y + DEER_HEAD.y * k, spot.z + DEER_HEAD.z * k), REIN, c.harness)
  }
  const built = builder.build()

  // 馴鹿：每隻一個網格（上下奔跑、前後點頭）
  const deer = deerSpots.map((spot, i) => {
    const deerBuilder = createBuilder()
    addReindeer(deerBuilder, k, c)
    const deerBuilt = deerBuilder.build()
    deerBuilt.object.position.set(spot.x, spot.y, spot.z)
    return { built: deerBuilt, spot, phase: i * r.phaseStep }
  })

  const object = new THREE.Group()
  object.add(built.object, ...deer.map((d) => d.built.object))
  if (santa) object.add(santa.object)

  return {
    object,
    cargo: new THREE.Vector3(0, s.bodyLift + s.cargo.y, s.cargo.z),
    seat,
    /**
     * 每格：馴鹿奔跑、聖誕老人揮手；intensity 是奔跑的程度（0 = 停在地上站著、1 = 在空中奔跑）
     * cheer（階段 7）：被點到的反應進度（0 沒事、0～1）：馴鹿點頭
     */
    update(elapsed, intensity = 1, cheer = 0) {
      santa?.update(elapsed)
      const nod = cheer > 0 ? Math.sin(cheer * n.nods * Math.PI * 2) * n.nod * (1 - cheer) : 0
      for (const d of deer) {
        const t = elapsed * r.bobSpeed + d.phase
        d.built.object.position.y = d.spot.y - (1 - intensity) * r.standDrop + Math.sin(t) * r.bob * intensity
        d.built.object.rotation.x = Math.cos(t) * r.pitch * intensity + nod
      }
    },
    dispose() {
      built.dispose()
      santa?.dispose()
      for (const d of deer) d.built.dispose()
    },
  }
}

function outlineShape(L, H) {
  const shape = new THREE.Shape()
  for (const [command, ...v] of OUTLINE) {
    if (command === 'move') shape.moveTo(v[0] * L, v[1] * H)
    else if (command === 'line') shape.lineTo(v[0] * L, v[1] * H)
    else shape.quadraticCurveTo(v[0] * L, v[1] * H, v[2] * L, v[3] * H)
  }
  return shape
}

// 從 from 到 to 的細桿（圓柱）
function addRod(builder, from, to, { radius, sides }, color) {
  const direction = to.clone().sub(from)
  const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, direction.clone().normalize()))
  const middle = from.clone().add(to).multiplyScalar(HALF)
  builder.solid(new THREE.CylinderGeometry(radius, radius, direction.length(), sides), color, {
    x: middle.x,
    y: middle.y,
    z: middle.z,
    rx: turn.x,
    ry: turn.y,
    rz: turn.z,
  })
}

// 一隻在空中奔跑的馴鹿：DEER_PARTS 的零件放大 k 倍
function addReindeer(builder, k, colors) {
  const seg = DEER_SEGMENTS
  for (const part of DEER_PARTS) {
    for (const side of part.mirror ? [-1, 1] : [1]) {
      const { x = 0, y = 0, z = 0, rx = 0, rz = 0, sy = 1 } = part.at
      builder.solid(partGeometry(part, k, seg), colors[part.color], { x: x * k * side, y: y * k, z: z * k, rx, rz: rz * side, sy })
    }
  }
}

function partGeometry(part, k, seg) {
  const r = part.r * k
  if (part.shape === 'sphere') return new THREE.SphereGeometry(r, seg, seg / 2)
  if (part.shape === 'capsule') return new THREE.CapsuleGeometry(r, Math.max(0, part.length * k - r * 2), seg / 4, seg)
  if (part.shape === 'cone') return new THREE.ConeGeometry(r, part.length * k, seg / 2)
  if (part.shape === 'torus') return new THREE.TorusGeometry(r, part.tube * k, seg / 2, seg)
  return new THREE.CylinderGeometry(r, r, part.length * k, seg / 2)
}
