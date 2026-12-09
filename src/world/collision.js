// 碰撞（spec 4.4）：在地面上（XZ 平面）用圓形與方形擋住玩家，海邊也擋住
// 碰撞物放進格子裡，只檢查玩家附近的格子
// 另外記錄「有高度的地板」（自己家的石階、室內地板）：玩家站在上面時高度取地板和地形的最大值
import { movementConfig } from '../config/movement.js'
import { walkableRadius } from './ground.js'

const CELL_SIZE = 16 // 格子大小（公尺）：碰撞物會放進它覆蓋到的所有格子
const EPSILON = 1e-6 // 太小的距離視為 0，避免除以 0

/**
 * 碰撞物：
 * - 圓形 { type: 'circle', x, z, r }
 * - 方形 { type: 'box', x, z, halfWidth, halfDepth, rotation }（rotation：繞 Y 軸的弧度，同 three.js）
 * 地板：方形加上高度 { ..., heightBack, heightFront, maxHeight?, overWater? }
 * - 高度從方形自己座標的 -Z 端（heightBack）線性變到 +Z 端（heightFront），可做成斜坡；maxHeight 是上限
 * - overWater：伸到海上的地板（港口的碼頭）：站在上面時不受海邊的限制（碼頭兩側要自己用碰撞物擋住）
 */
export function createCollisionWorld() {
  const cells = new Map()
  const key = (gx, gz) => `${gx},${gz}`

  function bounds(c) {
    const reach = c.type === 'circle' ? c.r : Math.hypot(c.halfWidth, c.halfDepth)
    return {
      minX: Math.floor((c.x - reach) / CELL_SIZE),
      maxX: Math.floor((c.x + reach) / CELL_SIZE),
      minZ: Math.floor((c.z - reach) / CELL_SIZE),
      maxZ: Math.floor((c.z + reach) / CELL_SIZE),
    }
  }

  function add(collider) {
    if (collider.type === 'box') {
      collider.cos = Math.cos(collider.rotation)
      collider.sin = Math.sin(collider.rotation)
    }
    const b = bounds(collider)
    for (let gx = b.minX; gx <= b.maxX; gx++) {
      for (let gz = b.minZ; gz <= b.maxZ; gz++) {
        const k = key(gx, gz)
        if (!cells.has(k)) cells.set(k, [])
        cells.get(k).push(collider)
      }
    }
  }

  function remove(collider) {
    const b = bounds(collider)
    for (let gx = b.minX; gx <= b.maxX; gx++) {
      for (let gz = b.minZ; gz <= b.maxZ; gz++) {
        const list = cells.get(key(gx, gz))
        const i = list?.indexOf(collider) ?? -1
        if (i >= 0) list.splice(i, 1)
      }
    }
  }

  function nearby(x, z, radius) {
    const found = new Set()
    const minX = Math.floor((x - radius) / CELL_SIZE)
    const maxX = Math.floor((x + radius) / CELL_SIZE)
    const minZ = Math.floor((z - radius) / CELL_SIZE)
    const maxZ = Math.floor((z + radius) / CELL_SIZE)
    for (let gx = minX; gx <= maxX; gx++) {
      for (let gz = minZ; gz <= maxZ; gz++) {
        for (const c of cells.get(key(gx, gz)) ?? []) found.add(c)
      }
    }
    return found
  }

  /** 把位置（{ x, z }，會直接修改）推出所有碰撞物與海邊 */
  function resolve(position, radius) {
    for (let i = 0; i < movementConfig.collisionIterations; i++) {
      for (const c of nearby(position.x, position.z, radius)) {
        if (c.type === 'circle') pushOutOfCircle(position, radius, c)
        else pushOutOfBox(position, radius, c)
      }
    }
    // 不能走進海裡（站在伸到海上的碼頭上除外）
    const limit = walkableRadius() - radius
    const r = Math.hypot(position.x, position.z)
    if (r > limit && !onOverWaterFloor(position.x, position.z)) {
      position.x *= limit / r
      position.z *= limit / r
    }
  }

  const floors = new Set()

  function addFloor(floor) {
    floor.cos = Math.cos(floor.rotation)
    floor.sin = Math.sin(floor.rotation)
    floors.add(floor)
  }

  function removeFloor(floor) {
    floors.delete(floor)
  }

  // (x, z) 在某塊地板的範圍裡
  function inside(f, x, z) {
    const dx = x - f.x
    const dz = z - f.z
    return Math.abs(dx * f.cos - dz * f.sin) <= f.halfWidth && Math.abs(dx * f.sin + dz * f.cos) <= f.halfDepth
  }

  function onOverWaterFloor(x, z) {
    for (const f of floors) {
      if (f.overWater && inside(f, x, z)) return true
    }
    return false
  }

  /** (x, z) 上最高的地板高度；不在任何地板上時回傳 -Infinity（地板只有幾塊，直接全部檢查） */
  function floorHeight(x, z) {
    let height = -Infinity
    for (const f of floors) {
      const dx = x - f.x
      const dz = z - f.z
      const lx = dx * f.cos - dz * f.sin
      const lz = dx * f.sin + dz * f.cos
      if (Math.abs(lx) > f.halfWidth || Math.abs(lz) > f.halfDepth) continue
      const t = (lz + f.halfDepth) / (2 * f.halfDepth)
      const h = Math.min(f.maxHeight ?? Infinity, f.heightBack + (f.heightFront - f.heightBack) * t)
      height = Math.max(height, h)
    }
    return height
  }

  /** 半徑 radius 的圓放在 (x, z) 會不會碰到碰撞物或超出海邊（下車、降落時找空地用，不會移動任何東西） */
  function blocked(x, z, radius) {
    if (Math.hypot(x, z) > walkableRadius() - radius) return true
    for (const c of nearby(x, z, radius)) {
      if (c.type === 'circle' ? Math.hypot(x - c.x, z - c.z) < radius + c.r : distanceToBox(c, x, z) < radius) return true
    }
    return false
  }

  return { add, remove, resolve, addFloor, removeFloor, floorHeight, blocked }
}

// 點到方形的距離（在方形裡面是 0）
function distanceToBox(c, x, z) {
  const dx = x - c.x
  const dz = z - c.z
  const lx = Math.abs(dx * c.cos - dz * c.sin) - c.halfWidth
  const lz = Math.abs(dx * c.sin + dz * c.cos) - c.halfDepth
  return Math.hypot(Math.max(0, lx), Math.max(0, lz))
}

function pushOutOfCircle(p, radius, c) {
  const dx = p.x - c.x
  const dz = p.z - c.z
  const dist = Math.hypot(dx, dz)
  const min = radius + c.r
  if (dist >= min) return
  if (dist < EPSILON) {
    p.x = c.x + min
    return
  }
  p.x = c.x + (dx / dist) * min
  p.z = c.z + (dz / dist) * min
}

function pushOutOfBox(p, radius, c) {
  // 換到方形自己的座標（three.js 繞 Y 軸旋轉的反向：lx = dx·cos − dz·sin、lz = dx·sin + dz·cos）
  const dx = p.x - c.x
  const dz = p.z - c.z
  const lx = dx * c.cos - dz * c.sin
  const lz = dx * c.sin + dz * c.cos
  const qx = Math.max(-c.halfWidth, Math.min(c.halfWidth, lx))
  const qz = Math.max(-c.halfDepth, Math.min(c.halfDepth, lz))
  let ox = lx - qx
  let oz = lz - qz
  const dist = Math.hypot(ox, oz)
  if (dist >= radius) return

  let nx
  let nz
  if (dist > EPSILON) {
    // 在方形外面：沿最近點的方向推開
    nx = qx + (ox / dist) * radius
    nz = qz + (oz / dist) * radius
  } else {
    // 中心已經在方形裡面：從最近的一邊推出去
    const toX = c.halfWidth - Math.abs(lx)
    const toZ = c.halfDepth - Math.abs(lz)
    if (toX < toZ) {
      nx = Math.sign(lx || 1) * (c.halfWidth + radius)
      nz = lz
    } else {
      nx = lx
      nz = Math.sign(lz || 1) * (c.halfDepth + radius)
    }
  }
  // 換回世界座標
  p.x = c.x + nx * c.cos + nz * c.sin
  p.z = c.z - nx * c.sin + nz * c.cos
}
