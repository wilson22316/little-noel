// 送禮物的光柱和丟禮物的動畫（roadmap 階段 5、spec 16）：送禮進行中才載入（activities.js）
// - 還沒送的鄰居：煙囪上方一道發光的光柱、一個轉圈的大禮物，從遠處就看得到要送哪一戶
// - 鄰居都送完：換自己家的煙囪亮起來
// - 丟禮物：禮物從雪橇掉進煙囪、縮進去，煙囪口噴出彩紙
import * as THREE from 'three'
import { activityConfig } from '../../config/activities.js'
import { styleConfig } from '../../config/style.js'
import { brownstoneLayout } from '../buildings/brownstone.js'
import { EFFECTS_LAYER } from '../postprocess/paperPost.js'
import { createConfetti } from '../teleport/confetti.js'
import { createGiftBoxModel } from './props.js'

const BEACON_SIDES = 16
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0)

/**
 * @param {object} options
 * @param {{ chimney: { x: number, z: number } }[]} options.targets 要送的鄰居（layout.js 的 brownstoneRow 裡的幾戶）
 * @param {{ chimney: { x: number, z: number } }} options.home 自己的家
 */
export function createDeliveryVisuals({ targets, home }) {
  const d = activityConfig.delivery
  const b = d.beacon
  const colors = styleConfig.activities
  const layout = brownstoneLayout()
  const houses = [...targets, home] // 最後一個是自己的家
  const tops = houses.map((house) => new THREE.Vector3(house.chimney.x, layout.chimneyTop, house.chimney.z)) // 煙囪口
  const giftColors = (i) => (i < targets.length ? colors.dropGifts[i % colors.dropGifts.length] : colors.gift)
  const object = new THREE.Group()

  // 光柱：一個 InstancedMesh，底部在煙囪口；半透明、疊加發光，後製不描墨線
  const columnGeometry = new THREE.CylinderGeometry(b.radius, b.radius, b.height, BEACON_SIDES, 1, true).translate(0, b.height / 2, 0)
  const columnMaterial = new THREE.MeshBasicMaterial({
    color: colors.beacon,
    transparent: true,
    opacity: b.opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    toneMapped: false,
  })
  const columns = new THREE.InstancedMesh(columnGeometry, columnMaterial, houses.length)
  const matrix = new THREE.Matrix4()
  tops.forEach((top, i) => columns.setMatrixAt(i, matrix.makeTranslation(top.x, top.y, top.z)))
  columns.computeBoundingSphere() // 用全部亮著的樣子算一次，之後只有藏起來
  tops.forEach((_, i) => columns.setMatrixAt(i, HIDDEN))
  columns.layers.set(EFFECTS_LAYER)
  columns.visible = false
  object.add(columns)

  // 光柱上方轉圈的大禮物
  const beaconGifts = houses.map((_, i) => {
    const gift = createGiftBoxModel(b.giftSize, giftColors(i))
    gift.object.visible = false
    object.add(gift.object)
    return gift
  })
  const shown = houses.map(() => false)

  // 丟下去的禮物、煙囪口的彩紙
  const falling = [] // { gift, from, to, time, onArrive }
  const confetti = createConfetti()
  object.add(confetti.object)

  function setShown(i, value) {
    if (shown[i] === value) return
    shown[i] = value
    const top = tops[i]
    columns.setMatrixAt(i, value ? matrix.makeTranslation(top.x, top.y, top.z) : HIDDEN)
    columns.instanceMatrix.needsUpdate = true
    beaconGifts[i].object.visible = value
  }

  function updateFalling(dt) {
    for (let k = falling.length - 1; k >= 0; k--) {
      const f = falling[k]
      const o = f.gift.object
      f.time += dt
      if (f.time < d.dropSeconds) {
        // 水平等速、垂直越掉越快（從雪橇掉到煙囪口）
        const t = f.time / d.dropSeconds
        o.position.set(f.from.x + (f.to.x - f.from.x) * t, f.from.y + (f.to.y - f.from.y) * t * t, f.from.z + (f.to.z - f.from.z) * t)
        o.rotation.y += d.dropSpin * dt
        continue
      }
      // 縮進煙囪
      const t = Math.min(1, (f.time - d.dropSeconds) / d.sinkSeconds)
      o.position.set(f.to.x, f.to.y - t * d.giftSize, f.to.z)
      o.scale.setScalar(Math.max(1 - t, Number.EPSILON))
      if (t < 1) continue
      falling.splice(k, 1)
      object.remove(o)
      f.gift.dispose()
      confetti.burst(f.to, layout.top)
      f.onArrive()
    }
  }

  return {
    object,
    /**
     * 丟禮物：從 from（雪橇的位置）掉進第 i 戶的煙囪，掉進去之後呼叫 onArrive
     * @param {number} i
     * @param {THREE.Vector3} from
     * @param {() => void} onArrive
     */
    drop(i, from, onArrive) {
      const gift = createGiftBoxModel(d.giftSize, giftColors(i))
      object.add(gift.object)
      falling.push({ gift, from: from.clone(), to: tops[i], time: 0, onArrive })
    },
    /**
     * 每格
     * @param {object} options
     * @param {boolean} options.active 送禮進行中
     * @param {number[]} options.delivered 送到了哪幾戶
     * @param {boolean} options.homeNext 鄰居都送完了，換自己的家
     */
    update(dt, elapsed, { active, delivered, homeNext }) {
      let any = false
      for (let i = 0; i < houses.length; i++) {
        const value = i < targets.length ? active && !delivered.includes(i) : homeNext
        setShown(i, value)
        any ||= value
        if (!value) continue
        const gift = beaconGifts[i].object
        gift.position.set(tops[i].x, tops[i].y + b.giftLift + Math.sin(elapsed * b.bobSpeed + i) * b.bob, tops[i].z)
        gift.rotation.y = elapsed * b.spin + i
      }
      columns.visible = any
      columnMaterial.opacity = b.opacity * (1 + b.pulse * Math.sin(elapsed * b.pulseSpeed))
      updateFalling(dt)
      confetti.update(dt)
    },
  }
}
