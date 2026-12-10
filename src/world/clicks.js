// 點東西有反應（roadmap 階段 7、spec 18.5）：只對登記過的東西做射線檢查，不檢查整個場景
// 可以點的東西：{ object?, test?(raycaster), react(hit), enabled?(), indoor? }
// - object：用射線打這個物件（含子物件）；看不見的（自己或上層 visible = false）不算
// - test(raycaster)：自己算有沒有打到（例如路人是 InstancedMesh，用身體的球算）→ { distance, point, ... } 或 null
// - react(hit)：點到了要做什麼；回傳 { place?, sound? }（打開哪個地點的卡片、播哪個音效），沒有反應回傳 null
// - indoor：室內的東西（entrances.js 加的）；在屋裡只點得到這些，因為射線會穿過室內的牆打到外面
import * as THREE from 'three'

const NO_POINTS = 0 // 光暈（Points）不算：射線預設離點 1 公尺內就算打到

export function createClicks() {
  const targets = new Set()
  const raycaster = new THREE.Raycaster()
  raycaster.params.Points.threshold = NO_POINTS
  const ndc = new THREE.Vector2()
  const hits = []

  function shown(object) {
    for (let o = object; o; o = o.parent) if (!o.visible) return false
    return true
  }

  // 這個東西被射線打到的最近一點（看得見的）
  function firstHit(target) {
    if (target.test) return target.test(raycaster)
    hits.length = 0
    raycaster.intersectObject(target.object, true, hits)
    return hits.find((hit) => shown(hit.object)) ?? null
  }

  return {
    add(target) {
      targets.add(target)
      return target
    },
    remove(target) {
      targets.delete(target)
    },
    /**
     * 從畫面上的一點打出射線，找最近的可以點的東西（先打到的擋住後面的）
     * @param {{ x: number, y: number }} tap 畫面座標（CSS 像素，同 clientX、clientY）
     * @param {THREE.Camera} camera
     * @param {DOMRect} rect canvas 在畫面上的範圍
     * @param {(point: THREE.Vector3, target: object) => boolean} [allow] 打到的點能不能算（人物視角的距離限制、在屋裡只算室內的東西）
     * @returns {{ target: object, hit: object } | null}
     */
    pick(tap, camera, rect, allow) {
      ndc.set(((tap.x - rect.left) / rect.width) * 2 - 1, -((tap.y - rect.top) / rect.height) * 2 + 1)
      raycaster.setFromCamera(ndc, camera)
      let best = null
      for (const target of targets) {
        if (target.enabled && !target.enabled()) continue
        const hit = firstHit(target)
        if (!hit || (allow && !allow(hit.point, target))) continue
        if (!best || hit.distance < best.hit.distance) best = { target, hit }
      }
      return best
    },
  }
}
