// 分區懶載入（CLAUDE.md、spec 14）：每一區的模型用動態 import() 分開打包，
// 玩家靠近（或傳送前）才載入；載入後放進場景、加上碰撞、地板和可以進去的建築
// 只載入已經蓋好的地點（phase 不超過 builtPhase）
// 階段 6：一打開就鳥瞰全島，所以一開始就用 loadAll() 全部載入（spec 17.6）；靠近才載入的規則留著，loadAll 失敗的區域靠近時會再試
// 階段 7：區域裡的遊樂設施登記到 rides；區域的建築可以點（spec 18.5）：點到了打開最近的地點的卡片（區域可以自己給 clicks 換掉）
import { outerConfig } from '../config/outer.js'
import { rideConfig } from '../config/rides.js'
import { townConfig } from '../config/town.js'
import { getPlace } from '../data/places.js'
import { groundHeight } from './ground.js'
import { isBuilt, placePosition } from './layout.js'

// 區域清單：places 是這一區包含的地點（用來算距離），load 載入區域模組（模組要匯出 createZone()）
// distance：離地點多近就載入（沒寫就是 townConfig.zoneLoadDistance）；大型地標從整座島都看得到（spec 2.5）
const zoneList = [
  { places: ['tree-plaza'], load: () => import('./zones/plaza.js') },
  { places: ['gift-shop', 'sweets', 'cocoa'], load: () => import('./zones/innerShops.js') },
  { places: ['residential', 'home'], load: () => import('./zones/residential.js') },
  { places: ['bakery'], load: () => import('./zones/bakery.js') },
  { places: ['post-office'], load: () => import('./zones/postOffice.js') },
  { places: ['gingerbread'], load: () => import('./zones/gingerbread.js') },
  { places: ['ski'], load: () => import('./zones/skiSlopes.js'), distance: () => outerConfig.zoneLoadDistance },
  { places: ['park'], load: () => import('./zones/twinklePark.js'), distance: () => outerConfig.zoneLoadDistance },
  { places: ['park'], load: () => import('./zones/ferrisWheel.js'), distance: () => outerConfig.landmarkLoadDistance },
  { places: ['park'], load: () => import('./zones/coaster.js'), distance: () => outerConfig.zoneLoadDistance },
  { places: ['tree-farm'], load: () => import('./zones/treeFarm.js'), distance: () => outerConfig.zoneLoadDistance },
  { places: ['lake-cabin'], load: () => import('./zones/lakeCabin.js'), distance: () => outerConfig.zoneLoadDistance },
  { places: ['harbor'], load: () => import('./zones/hollyHarbor.js'), distance: () => outerConfig.zoneLoadDistance },
]

/**
 * createZone() 回傳 { object, colliders（世界座標）, dispose(), update?(dt, elapsed),
 *   floors?（有高度的地板，世界座標）, entrances?（可以進去的建築，見 entrances.js）,
 *   rides?（遊樂設施，見 rides/rides.js）, clicks?（可以點的東西，見 clicks.js；沒給就是「點建築打開地點卡片」） }
 * @param {object} options
 * @param {THREE.Scene} options.scene
 * @param {object} options.collision 碰撞世界（collision.js）
 * @param {object} options.entrances 可以進去的建築（entrances.js）
 * @param {object} options.rides 遊樂設施（rides/rides.js）
 * @param {object} options.clicks 可以點的東西（clicks.js）
 */
export function createZoneLoader({ scene, collision, entrances, rides, clicks }) {
  const requests = new Map() // 區域 → 載入中或已載入的 Promise
  const mounted = new Map() // 區域 → { module, zone }

  function distanceTo(zone, x, z) {
    return Math.min(
      ...zone.places.map((id) => {
        const p = placePosition(getPlace(id))
        return Math.hypot(p.x - x, p.z - z)
      }),
    )
  }

  // 點到區域裡的建築：離這一區的哪個地點最近就打開那個地點的卡片；地面上的鋪面、道路不算
  // 一區有好幾個地點（內圈的三家店）時，要在那個地點的 placeRadius 以內（路燈、路牌不算）
  function placeClick(entry, zone) {
    const c = rideConfig.clicks
    return {
      object: zone.object,
      react(hit) {
        const { x, y, z } = hit.point
        if (y - groundHeight(x, z) < c.minHeight) return null
        let best = null
        let bestDistance = Infinity
        for (const id of entry.places) {
          const p = placePosition(getPlace(id))
          const d = Math.hypot(p.x - x, p.z - z)
          const near = entry.places.length === 1 || d < c.placeRadius
          if (near && d < bestDistance) {
            best = id
            bestDistance = d
          }
        }
        return best ? { place: best, sound: 'tap' } : null
      },
    }
  }

  function mount(entry, module) {
    const zone = module.createZone()
    scene.add(zone.object)
    for (const c of zone.colliders) collision.add(c)
    for (const f of zone.floors ?? []) collision.addFloor(f)
    for (const e of zone.entrances ?? []) entrances.add(e)
    for (const r of zone.rides ?? []) rides.add(r)
    const zoneClicks = (zone.clicks ?? [placeClick(entry, zone)]).map((c) => clicks.add(c))
    mounted.set(entry, { module, zone, clicks: zoneClicks })
  }

  function unmount(entry) {
    const { zone, clicks: zoneClicks } = mounted.get(entry)
    for (const c of zoneClicks) clicks.remove(c)
    for (const r of zone.rides ?? []) rides.remove(r)
    for (const e of zone.entrances ?? []) entrances.remove(e)
    scene.remove(zone.object)
    for (const c of zone.colliders) collision.remove(c)
    for (const f of zone.floors ?? []) collision.removeFloor(f)
    zone.dispose()
  }

  function request(entry) {
    if (!requests.has(entry)) {
      const promise = entry
        .load()
        .then((module) => mount(entry, module))
        .catch((error) => console.error('區域載入失敗：', entry.places.join('、'), error))
      requests.set(entry, promise)
    }
    return requests.get(entry)
  }

  const isNear = (entry, x, z) =>
    entry.places.some((id) => isBuilt(getPlace(id))) && distanceTo(entry, x, z) < (entry.distance?.() ?? townConfig.zoneLoadDistance)

  return {
    /** 每一格：開始載入靠近玩家的區域，並更新已載入區域的動畫 */
    update(position, dt, elapsed) {
      for (const entry of zoneList) {
        if (!requests.has(entry) && isNear(entry, position.x, position.z)) request(entry)
      }
      for (const { zone } of mounted.values()) zone.update?.(dt, elapsed)
    },
    /** 傳送前：等目的地附近的區域載入完成 */
    loadNear(x, z) {
      return Promise.all(zoneList.filter((entry) => isNear(entry, x, z)).map(request))
    },
    /** 一打開時（鳥瞰看得到整座島）：載入全部已經蓋好的區域 */
    loadAll() {
      return Promise.all(zoneList.filter((entry) => entry.places.some((id) => isBuilt(getPlace(id)))).map(request))
    },
    /** 開發面板改了尺寸或顏色：已載入的區域重新建立 */
    rebuild() {
      for (const [entry, { module }] of mounted) {
        unmount(entry)
        mount(entry, module)
      }
    },
    /** 已載入幾個區域（除錯用） */
    get loadedCount() {
      return mounted.size
    },
  }
}
