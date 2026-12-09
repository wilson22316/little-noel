// 禮物袋的外觀（傳送動畫，spec 5）：紅色的大袋子，袋口用金色繩子綁起來、上面一圈荷葉邊；袋口可以打開
// 外面是袋身、裡面是深色內襯（第一人稱從袋子裡往外看時看到的是內襯）
// 之後可以整個換成 Blender 模型（roadmap 階段 6）；移動、彈跳、抖動由 arrival.js 控制 object 的位置、旋轉、縮放
// 介面：createGiftBagModel() → { object（原點在袋底中間、袋口朝上）, setOpen(0～1), mouthHeight（目前袋口的高度）, dispose() }
import * as THREE from 'three'
import { teleportConfig } from '../../config/teleport.js'
import { createMaterial, disposeMaterial } from '../materials.js'

const ROPE_SEGMENTS = { radial: 6, tubular: 24 }
const EPSILON = 1e-6

export function createGiftBagModel() {
  const b = teleportConfig.bag
  const closed = b.closedProfile
  const open = b.openProfile
  const count = closed.length
  const shape = closed.map(() => [0, 0])

  // 袋身（正面）與內襯（背面，比袋身小一點）用同一組輪廓
  const sackMaterial = createMaterial({ color: b.colors.sack })
  const liningMaterial = createMaterial({ color: b.colors.lining, side: THREE.BackSide })
  const sack = new THREE.Mesh(latheGeometry(count, b.segments), sackMaterial)
  const lining = new THREE.Mesh(latheGeometry(count, b.segments), liningMaterial)
  sack.castShadow = true
  const ropeMaterial = createMaterial({ color: b.colors.rope })
  const rope = new THREE.Mesh(new THREE.BufferGeometry(), ropeMaterial)
  rope.rotation.x = Math.PI / 2

  const object = new THREE.Group()
  object.add(sack, lining, rope)

  let current = -1
  /** 袋口打開的程度：0 = 綁起來、1 = 全開 */
  function setOpen(amount) {
    const t = Math.max(0, Math.min(1, amount))
    if (t === current) return
    current = t
    for (let j = 0; j < count; j++) {
      shape[j][0] = (closed[j][0] + (open[j][0] - closed[j][0]) * t) * b.radius
      shape[j][1] = closed[j][1] + (open[j][1] - closed[j][1]) * t
    }
    shapeLathe(sack.geometry, shape, b.segments, 0)
    shapeLathe(lining.geometry, shape, b.segments, b.lining)
    // 綁繩跟著袋口變大、往下滑（只有打開的那一下會重做幾何）
    const [r, y] = shape[b.tie]
    rope.position.y = y
    rope.geometry.dispose()
    rope.geometry = new THREE.TorusGeometry(r + b.rope, b.rope, ROPE_SEGMENTS.radial, ROPE_SEGMENTS.tubular)
  }
  setOpen(0)

  return {
    object,
    setOpen,
    /** 袋口（綁繩那一圈）目前的高度（自己的座標），彩紙從這裡噴出來 */
    get mouthHeight() {
      return shape[b.tie][1]
    },
    dispose() {
      sack.geometry.dispose()
      lining.geometry.dispose()
      rope.geometry.dispose()
      disposeMaterial(sackMaterial)
      disposeMaterial(liningMaterial)
      disposeMaterial(ropeMaterial)
    },
  }
}

// 旋轉成形的網格（點的順序同 three.js 的 LatheGeometry：每一圈的位置 i，輪廓的第 j 個點）；位置之後由 shapeLathe 填
function latheGeometry(count, segments) {
  const geometry = new THREE.BufferGeometry()
  const vertices = (segments + 1) * count
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(vertices * 3), 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(vertices * 3), 3))
  const index = []
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < count - 1; j++) {
      const a = i * count + j
      const b = a + count
      index.push(a, b, a + 1, b + 1, a + 1, b)
    }
  }
  geometry.setIndex(index)
  return geometry
}

// 依輪廓填入位置和法線（法線直接從輪廓的斜率算，接縫才不會有一條線）；inset：往內縮多少（內襯）
function shapeLathe(geometry, shape, segments, inset) {
  const position = geometry.attributes.position
  const normal = geometry.attributes.normal
  const count = shape.length
  for (let j = 0; j < count; j++) {
    // 輪廓在這一點的切線（前後兩點的差），法線是切線轉 90°（朝外）
    const prev = shape[Math.max(0, j - 1)]
    const next = shape[Math.min(count - 1, j + 1)]
    const dr = next[0] - prev[0]
    const dy = next[1] - prev[1]
    const length = Math.hypot(dr, dy) || 1
    const nr = dy / length
    const ny = -dr / length
    const r = Math.max(0, shape[j][0] - inset)
    const y = shape[j][1] + (r < EPSILON ? inset : 0)
    for (let i = 0; i <= segments; i++) {
      const phi = (i / segments) * Math.PI * 2
      const v = i * count + j
      position.setXYZ(v, r * Math.sin(phi), y, r * Math.cos(phi))
      normal.setXYZ(v, nr * Math.sin(phi), ny, nr * Math.cos(phi))
    }
  }
  position.needsUpdate = true
  normal.needsUpdate = true
  geometry.computeBoundingSphere()
}
