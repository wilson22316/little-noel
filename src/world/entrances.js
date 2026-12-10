// 可以進去的建築（spec 7）：走進門就直接進屋，不切換畫面
// - 靠近門口才用動態 import() 載入室內（src/world/interiors/），載入後一直留著（和區域一樣）
// - 室內載入後，外殼的碰撞換成室內的牆和家具；玩家靠近時門自動打開
// - 玩家在屋裡：隱藏外殼、顯示室內；出門後換回來
// - 第三人稱鏡頭不能穿牆：在屋裡時不能退出房間，在屋外時不能退進已載入室內的建築
// - 室內的互動點（階段 5：小狗小貓、聖誕樹、寫信桌…）：室內載入後加進互動提示，玩家在那棟屋裡才會出現
import { cameraConfig } from '../config/camera.js'
import { interiorConfig } from '../config/interiors.js'
import { placeColliders } from './buildings/kit.js'

// 室內清單：地點 id → 載入室內模組（模組要匯出 createInterior()）
const interiorList = {
  home: () => import('./interiors/home.js'),
  bakery: () => import('./interiors/bakery.js'),
  'post-office': () => import('./interiors/postOffice.js'),
  gingerbread: () => import('./interiors/gingerbread.js'),
}

const EPSILON = 1e-6

/**
 * 入口（區域回傳的 entrances 裡的一筆）：
 * - place：地點 id；at：建築的位置與旋轉 { x, z, ry }；doorway：門口中間（建築自己的座標 { x, z }）
 * - door：會開的門（door.js）；exterior：進屋時隱藏的外殼
 * - colliders：外殼的碰撞（世界座標）；bounds：外殼的範圍 { halfWidth, halfDepth, height }（鏡頭不能退進去）
 *
 * createInterior(context) 回傳（建築自己的座標）：
 * { object, colliders, floors, room: { minX, maxX, back, front, facade, floor, ceiling }, anchors?, interactions?,
 *   update?(dt, elapsed, { player }), dispose() }
 * - room 是室內的空間：左右牆、後牆、前牆的內面，facade 是門口那面外牆，floor、ceiling 是地板和天花板的高度
 * - anchors：室內的位置（{ x, y, z, ry? }，ry 是面向，同 rotation.y），例如從煙囪進屋站的地方 hearth
 * - interactions：室內的互動點（同 interactions.js，x、z 是建築自己的座標，可以是 getter）
 * - clicks：室內可以點的東西 [{ object, run(), enabled?() }]（階段 7：點小狗小貓，spec 18.5）；室內顯示時才點得到
 * - update 的 player：玩家在建築自己座標的位置 { x, z }
 * - context：階段 5 的互動要用的東西（activities/activities.js 的 createActivityContext）
 */
export function createEntrances({ scene, collision, interactions, clicks, context }) {
  const modules = new Map() // 地點 → 室內模組的 Promise
  const entries = new Map() // 入口 → 狀態
  let inside = null // 玩家在哪個入口的屋裡
  let blocked = false // 駕駛交通工具中：每棟建築整棟擋住（不能開進室內）
  let shown = null // 顯示哪個入口的室內（第一人稱時比 inside 早一點切換，見 update）

  function toLocal(entry, x, z) {
    const dx = x - entry.entrance.at.x
    const dz = z - entry.entrance.at.z
    return { x: dx * entry.cos - dz * entry.sin, z: dx * entry.sin + dz * entry.cos }
  }

  // 建築自己的座標 → 世界座標
  const worldX = (entry, x, z) => entry.entrance.at.x + x * entry.cos + z * entry.sin
  const worldZ = (entry, x, z) => entry.entrance.at.z - x * entry.sin + z * entry.cos

  function add(entrance) {
    const entry = {
      entrance,
      cos: Math.cos(entrance.at.ry),
      sin: Math.sin(entrance.at.ry),
      interior: null,
      loading: false,
      colliders: entrance.colliders, // 目前生效的碰撞：外殼，室內載入後換成室內的
      floors: [],
      points: [], // 室內的互動點（世界座標，加在 interactions 裡）
      clicks: [], // 室內可以點的東西（加在 clicks 裡）
      open: 0, // 門開的程度
    }
    const { x, z } = entrance.doorway
    entry.doorX = entrance.at.x + x * entry.cos + z * entry.sin
    entry.doorZ = entrance.at.z - x * entry.sin + z * entry.cos
    for (const c of entry.colliders) collision.add(c)
    entries.set(entrance, entry)
    if (blocked) block(entry)
  }

  // 整棟擋住：外殼範圍的方形碰撞物
  function block(entry) {
    const { at, bounds } = entry.entrance
    entry.blocker = { type: 'box', x: at.x, z: at.z, halfWidth: bounds.halfWidth, halfDepth: bounds.halfDepth, rotation: at.ry }
    collision.add(entry.blocker)
  }

  function unblock(entry) {
    if (!entry.blocker) return
    collision.remove(entry.blocker)
    entry.blocker = null
  }

  function remove(entrance) {
    const entry = entries.get(entrance)
    if (!entry) return
    entries.delete(entrance)
    unblock(entry)
    for (const c of entry.colliders) collision.remove(c)
    for (const f of entry.floors) collision.removeFloor(f)
    for (const p of entry.points) interactions.remove(p)
    for (const c of entry.clicks) clicks.remove(c)
    if (entry.interior) {
      scene.remove(entry.interior.object)
      entry.interior.dispose()
    }
    if (inside === entry) inside = null
    if (shown === entry) shown = null
  }

  function load(entry) {
    const place = entry.entrance.place
    if (!modules.has(place)) modules.set(place, interiorList[place]())
    entry.loading = true
    modules
      .get(place)
      .then((module) => mountInterior(entry, module))
      .catch((error) => console.error('室內載入失敗：', place, error))
  }

  function mountInterior(entry, module) {
    if (entries.get(entry.entrance) !== entry) return // 載入完成前區域已經重建（開發面板）
    const { at } = entry.entrance
    const interior = module.createInterior(context)
    interior.object.position.set(at.x, 0, at.z)
    interior.object.rotation.y = at.ry
    interior.object.visible = false
    scene.add(interior.object)
    for (const c of entry.colliders) collision.remove(c)
    entry.colliders = placeColliders(interior.colliders, at)
    for (const c of entry.colliders) collision.add(c)
    entry.floors = placeColliders(interior.floors, at)
    for (const f of entry.floors) collision.addFloor(f)
    // 室內的互動點：位置換成世界座標（每次讀都重算，會動的東西才跟得上），玩家在這棟屋裡才出現
    entry.points = (interior.interactions ?? []).map((p) =>
      interactions.add({
        get kind() {
          return p.kind
        },
        get target() {
          return p.target
        },
        get name() {
          return p.name
        },
        get x() {
          return worldX(entry, p.x, p.z)
        },
        get z() {
          return worldZ(entry, p.x, p.z)
        },
        get radius() {
          return p.radius
        },
        enabled: () => inside === entry && (p.enabled?.() ?? true),
        run: () => p.run(),
      }),
    )
    // 室內可以點的東西：物件在室內的 Group 裡，室內隱藏時射線不算（clicks.js），所以只有顯示中的室內點得到
    entry.clicks = (interior.clicks ?? []).map((c) =>
      clicks.add({
        object: c.object,
        indoor: true,
        react() {
          if (c.enabled && !c.enabled()) return null
          c.run()
          return {}
        },
      }),
    )
    entry.interior = interior
  }

  // 在屋裡：在左右牆和後牆之間、門口那面外牆以內；進出各留一點緩衝，站在門口才不會一直切換
  // extra：門口那面外牆再往外推多少也算（第一人稱的顯示用）
  function isInside(entry, position, wasInside, extra = 0) {
    const { x, z } = toLocal(entry, position.x, position.z)
    const room = entry.interior.room
    const margin = wasInside ? interiorConfig.insideMargin : -interiorConfig.insideMargin
    return x > room.minX && x < room.maxX && z > room.back && z < room.facade + margin + extra
  }

  function show(entry, indoors) {
    entry.entrance.exterior.visible = !indoors
    entry.interior.object.visible = indoors
  }

  /**
   * 每一格：載入靠近的室內、開關門、判斷玩家在不在屋裡
   * @param {object} [options]
   * @param {boolean} [options.firstPerson] 第一人稱（鏡頭就在玩家身上）
   * @returns {string | null} 玩家在哪個地點的屋裡（places.js 的 id），屋外是 null
   */
  function update(position, dt, elapsed, { firstPerson = false } = {}) {
    const door = interiorConfig.door
    // 第一人稱走到門口時，門口那面外牆離鏡頭不到 near 就會被切掉；外殼裡面是空的、室內又還沒顯示，整棟會被看穿。
    // 所以第一人稱「隱藏外殼、顯示室內」提早到離外牆 near 的地方；燈光、下雪、只走不跑、鏡頭限制還是照 inside
    const showMargin = firstPerson ? cameraConfig.near + interiorConfig.insideMargin : 0
    let next = null
    let nextShown = null
    for (const entry of entries.values()) {
      const distance = Math.hypot(position.x - entry.doorX, position.z - entry.doorZ)
      if (!entry.interior && !entry.loading && distance < interiorConfig.loadDistance) load(entry)
      // 門：室內載入後，玩家靠近就打開
      const target = entry.interior && distance < door.openDistance ? 1 : 0
      if (entry.open !== target) {
        const step = dt / door.seconds
        entry.open = target > entry.open ? Math.min(target, entry.open + step) : Math.max(target, entry.open - step)
        entry.entrance.door.setOpen(entry.open)
      }
      if (!entry.interior) continue
      if (isInside(entry, position, entry === inside)) next = entry
      if (isInside(entry, position, entry === shown, showMargin)) nextShown = entry
    }
    inside = next
    if (nextShown !== shown) {
      if (shown) show(shown, false)
      if (nextShown) show(nextShown, true)
      shown = nextShown
    }
    if (shown) shown.interior.update?.(dt, elapsed, { player: toLocal(shown, position.x, position.z) })
    return inside ? inside.entrance.place : null
  }

  /**
   * 第三人稱鏡頭從 target 往 direction（長度 1）最多能退多遠（cameraRig 的 limit）
   * 屋裡：不能退出房間（離牆、地板、天花板留 wallMargin）；屋外：不能退進已載入室內的建築
   */
  function limitCamera(target, direction, distance) {
    const margin = cameraConfig.thirdPerson.wallMargin
    let allowed = distance
    for (const entry of entries.values()) {
      if (!entry.interior) continue
      const local = toLocal(entry, target.x, target.z)
      const origin = [local.x, target.y, local.z]
      // 方向只轉、不移
      const dir = [direction.x * entry.cos - direction.z * entry.sin, direction.y, direction.x * entry.sin + direction.z * entry.cos]
      if (entry === inside) {
        const r = entry.interior.room
        const box = {
          min: [r.minX + margin, r.floor + margin, r.back + margin],
          max: [r.maxX - margin, r.ceiling - margin, r.front - margin],
        }
        allowed = Math.min(allowed, exitDistance(box, origin, dir))
      } else {
        const b = entry.entrance.bounds
        const box = {
          min: [-b.halfWidth - margin, 0, -b.halfDepth - margin],
          max: [b.halfWidth + margin, b.height + margin, b.halfDepth + margin],
        }
        if (contains(box, origin)) {
          // 外殼範圍內只有門口走得到：鏡頭可以往門外退，不能往屋裡退
          if (dir[2] <= 0) allowed = 0
        } else {
          allowed = Math.min(allowed, entryDistance(box, origin, dir))
        }
      }
    }
    return allowed
  }

  /**
   * 地點大門正前方 distance 公尺、面向大門的位置（傳送落點）
   * @returns {{ x: number, z: number, heading: number } | null} heading 是方位角（弧度）；地點沒有入口（或區域還沒載入）時是 null
   */
  function doorFront(place, distance) {
    for (const entry of entries.values()) {
      if (entry.entrance.place !== place) continue
      const { ry } = entry.entrance.at // 建築的正面朝自己的 +Z，在世界裡是 (sin ry, cos ry)
      return { x: entry.doorX + Math.sin(ry) * distance, z: entry.doorZ + Math.cos(ry) * distance, heading: -ry }
    }
    return null
  }

  /**
   * 室內某個位置（anchors 的 name）的世界座標和面向（從煙囪進屋用）：室內還沒載入就先載入
   * @returns {Promise<{ x: number, z: number, heading: number } | null>} heading 是方位角（弧度）；地點的區域還沒載入、沒有這個位置是 null
   */
  async function interiorSpot(place, name) {
    const entry = [...entries.values()].find((e) => e.entrance.place === place)
    if (!entry) return null
    if (!entry.interior) {
      if (!entry.loading) load(entry)
      await modules.get(place) // 掛上室內（mountInterior）在同一個 Promise 先登記的 then 裡，會先做完
    }
    const spot = entries.get(entry.entrance) === entry ? entry.interior?.anchors?.[name] : null
    if (!spot) return null
    const ry = entry.entrance.at.ry + (spot.ry ?? 0)
    return { x: worldX(entry, spot.x, spot.z), z: worldZ(entry, spot.x, spot.z), heading: Math.PI - ry } // 外觀的 rotation.y 換成方位角
  }

  /** 駕駛交通工具時整棟擋住（true）、下車後拿掉（false） */
  function setBlocked(value) {
    if (value === blocked) return
    blocked = value
    for (const entry of entries.values()) {
      if (blocked) block(entry)
      else unblock(entry)
    }
  }

  /** (x, z) 在某棟可以進去的建築範圍裡（下車、降落時避開） */
  function isInsideBuilding(x, z) {
    for (const entry of entries.values()) {
      const local = toLocal(entry, x, z)
      const b = entry.entrance.bounds
      if (Math.abs(local.x) <= b.halfWidth && Math.abs(local.z) <= b.halfDepth) return true
    }
    return false
  }

  return { add, remove, update, limitCamera, doorFront, interiorSpot, setBlocked, isInsideBuilding }
}

function contains(box, point) {
  return point.every((v, i) => v >= box.min[i] && v <= box.max[i])
}

// 從盒子裡的 origin 沿 dir 走多遠會碰到盒子的邊；origin 在某一軸已經超出、又往外走時是 0
function exitDistance(box, origin, dir) {
  let result = Infinity
  for (let i = 0; i < origin.length; i++) {
    if (dir[i] > EPSILON) result = Math.min(result, (box.max[i] - origin[i]) / dir[i])
    else if (dir[i] < -EPSILON) result = Math.min(result, (box.min[i] - origin[i]) / dir[i])
  }
  return Math.max(0, result)
}

// 從盒子外的 origin 沿 dir 走多遠會碰到盒子，碰不到是 Infinity（slab 法）
function entryDistance(box, origin, dir) {
  let near = -Infinity
  let far = Infinity
  for (let i = 0; i < origin.length; i++) {
    if (Math.abs(dir[i]) < EPSILON) {
      if (origin[i] < box.min[i] || origin[i] > box.max[i]) return Infinity
      continue
    }
    const a = (box.min[i] - origin[i]) / dir[i]
    const b = (box.max[i] - origin[i]) / dir[i]
    near = Math.max(near, Math.min(a, b))
    far = Math.min(far, Math.max(a, b))
  }
  if (near > far || far < 0) return Infinity
  return Math.max(0, near)
}
