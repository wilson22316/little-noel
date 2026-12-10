// 自己家的互動（roadmap 階段 5、spec 16）：火爐旁的小狗小貓、聖誕樹的吊飾、壁爐檯和餐桌的蠟燭、聖誕大餐、
// 送禮物的最後一份（放在聖誕樹下）、從煙囪進屋時爐口噴出來的煤灰
// 進度存在 stores.activities（context.state）；室內載入時照進度直接擺好，按了互動才播動畫
// 座標是建築自己的座標（同 interiors/home.js），高度是世界高度（地板已經算進去）
import * as THREE from 'three'
import { activityConfig, TABLE_STEPS } from '../../config/activities.js'
import { styleConfig } from '../../config/style.js'
import { treeOutline } from '../interiors/parts.js'
import { createConfetti } from '../teleport/confetti.js'
import { createCandleFlamesModel, createDinnerModel, createOrnamentsModel } from './homeProps.js'
import { createPets } from './pets.js'
import { createGiftBoxModel } from './props.js'

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)) // 吊飾一個接一個轉這個角度，平均散在樹上
const DINNER_LIFT = 0.006 // 大餐浮在桌巾上面一點點
const GIFT_TURN = 0.4 // 樹下那份禮物斜斜地放
// 餐桌每一步按下去做什麼（照 TABLE_STEPS 的順序）
const TABLE_KINDS = ['serveDinner', 'lightCandles', 'blowCandles', 'clearDinner']

// 會變大變小的東西：from → to，start 秒開始、花 seconds 秒
const linear = (k) => k
const easeIn = (k) => k * k
const backOut = (k) => {
  const o = activityConfig.home.pop.overshoot
  return 1 + (o + 1) * (k - 1) ** 3 + o * (k - 1) ** 2
}
function createTween(value) {
  return { from: value, to: value, start: 0, seconds: 0, ease: linear }
}
function valueAt(tween, now) {
  if (now >= tween.start + tween.seconds) return tween.to
  if (now <= tween.start) return tween.from
  return tween.from + (tween.to - tween.from) * tween.ease((now - tween.start) / tween.seconds)
}
function tweenTo(tween, to, now, { seconds, ease, delay = 0 }) {
  tween.from = valueAt(tween, now)
  tween.to = to
  tween.start = now + delay
  tween.seconds = seconds
  tween.ease = ease
}

/**
 * @param {object} options
 * @param {object} options.anchors interiors/home.js 的 anchors（dog、cat、tree、mantelCandles、tableCandles、dinner、hearth、fire）
 * @param {number} options.floorY 地板的高度
 * @param {object} options.context activities.js 的 createActivityContext
 */
export function createHomeActivities({ anchors, floorY, context }) {
  const h = activityConfig.home
  const o = h.ornaments
  const cd = h.candles
  const state = context.state
  const object = new THREE.Group()
  let now = 0 // 最近一格的時間（互動在兩格之間發生，用它當動畫的起點）

  // 小狗小貓
  const pets = createPets({ dog: anchors.dog, cat: anchors.cat, facing: anchors.hearth.ry, floorY, context })

  // 聖誕樹的吊飾：一批一批掛（第 i 個屬於第 i % batches 批，每批都散在整棵樹上）
  const tree = anchors.tree
  const outline = treeOutline(tree)
  const total = o.batches * o.perBatch
  const colors = styleConfig.activities.ornaments
  const spots = Array.from({ length: total }, (_, i) => {
    const y = (o.from + ((i + 1 / 2) / total) * (o.to - o.from)) * tree.height
    const r = outline(y) + o.out + o.radius
    const angle = i * GOLDEN_ANGLE
    return { x: tree.x + Math.sin(angle) * r, y: tree.y + y, z: tree.z - Math.cos(angle) * r, color: colors[i % colors.length] }
  })
  const ornaments = createOrnamentsModel(spots)
  const ornamentSizes = spots.map((_, i) => createTween(i % o.batches < state.ornaments ? 1 : 0))
  const shownOrnaments = spots.map(() => -1)

  // 蠟燭：前面是壁爐檯的、後面是餐桌的
  const wicks = [...anchors.mantelCandles, ...anchors.tableCandles]
  const mantel = anchors.mantelCandles.map((_, i) => i)
  const table = anchors.tableCandles.map((_, i) => anchors.mantelCandles.length + i)
  const flames = createCandleFlamesModel(wicks)
  const flameSizes = wicks.map((_, i) => createTween((mantel.includes(i) ? state.mantelCandles : state.table === TABLE_STEPS.lit) ? 1 : 0))

  // 聖誕大餐
  const dinner = createDinnerModel()
  dinner.object.position.set(anchors.dinner.x, anchors.dinner.y + DINNER_LIFT, anchors.dinner.z)
  const dinnerSize = createTween(state.table === TABLE_STEPS.empty ? 0 : 1)

  // 送禮物的最後一份：送完過一次就一直放在樹下
  const gift = createGiftBoxModel(h.gift.size)
  gift.object.position.set(tree.x + h.gift.x, floorY, tree.z + h.gift.z)
  gift.object.rotation.y = GIFT_TURN
  const giftSize = createTween(state.rounds > 0 ? 1 : 0)

  // 彩紙（禮物送完）、煤灰（從煙囪進屋）
  const confetti = createConfetti()
  const soot = createConfetti({ colors: styleConfig.activities.soot })
  object.add(pets.object, ornaments.object, flames.object, dinner.object, gift.object, confetti.object, soot.object)
  const offChimney = context.on('chimney', () => soot.burst(new THREE.Vector3(anchors.fire.x, anchors.fire.y, anchors.fire.z), floorY))

  function setCandles(indices, lit) {
    indices.forEach((i, k) => tweenTo(flameSizes[i], lit ? 1 : 0, now, { seconds: cd.lightSeconds, ease: lit ? backOut : easeIn, delay: k * cd.stagger }))
    context.sound(lit ? 'candle' : 'blow')
  }

  function hangOrnaments() {
    const batch = state.ornaments
    state.ornaments += 1
    let k = 0
    spots.forEach((_, i) => {
      if (i % o.batches !== batch) return
      tweenTo(ornamentSizes[i], 1, now, { seconds: o.popSeconds, ease: backOut, delay: k * o.stagger })
      k += 1
    })
    context.sound('sparkle')
  }

  function removeOrnaments() {
    state.ornaments = 0
    for (const size of ornamentSizes) tweenTo(size, 0, now, { seconds: o.popSeconds, ease: easeIn })
    context.sound('swish')
  }

  function placeGift() {
    state.delivery = { active: false, delivered: [], homeGift: false }
    state.rounds += 1
    giftSize.from = 0 // 每送完一輪都重新彈出來一次
    tweenTo(giftSize, 1, now, { seconds: h.dinner.popSeconds, ease: backOut })
    confetti.burst(gift.object.position, floorY)
    pets.celebrate()
    context.sound('celebrate')
    context.notice('deliveryComplete')
  }

  // 壁爐檯的互動點：蠟燭中間往屋內 mantelOut 公尺
  const mantelCenter = anchors.mantelCandles.reduce((sum, w) => sum.add(w), new THREE.Vector3()).divideScalar(anchors.mantelCandles.length)
  const out = { x: Math.sin(anchors.hearth.ry), z: Math.cos(anchors.hearth.ry) } // 爐口朝向屋內的方向

  const interactions = [
    ...pets.interactions,
    {
      // 聖誕樹：拿著禮物時放禮物，不然掛吊飾（掛滿了就全部取下）
      get kind() {
        if (state.delivery.homeGift) return 'placeGift'
        return state.ornaments >= o.batches ? 'removeOrnaments' : 'hangOrnaments'
      },
      target: 'tree',
      x: tree.x,
      z: tree.z,
      radius: o.interactRadius,
      run() {
        if (state.delivery.homeGift) placeGift()
        else if (state.ornaments >= o.batches) removeOrnaments()
        else hangOrnaments()
      },
    },
    {
      get kind() {
        return state.mantelCandles ? 'blowCandles' : 'lightCandles'
      },
      target: 'mantel',
      x: mantelCenter.x + out.x * cd.mantelOut,
      z: mantelCenter.z + out.z * cd.mantelOut,
      radius: cd.mantelRadius,
      run() {
        state.mantelCandles = !state.mantelCandles
        setCandles(mantel, state.mantelCandles)
      },
    },
    {
      // 餐桌：擺上大餐 → 點蠟燭 → 吹熄 → 收拾
      get kind() {
        return TABLE_KINDS[state.table]
      },
      get target() {
        return state.table === TABLE_STEPS.dinner || state.table === TABLE_STEPS.lit ? 'tableCandles' : 'dinner'
      },
      x: anchors.dinner.x,
      z: anchors.dinner.z,
      radius: h.table.interactRadius,
      run() {
        state.table = (state.table + 1) % TABLE_KINDS.length
        if (state.table === TABLE_STEPS.dinner) {
          tweenTo(dinnerSize, 1, now, { seconds: h.dinner.popSeconds, ease: backOut })
          context.sound('sparkle')
        } else if (state.table === TABLE_STEPS.lit) {
          setCandles(table, true)
        } else if (state.table === TABLE_STEPS.blown) {
          setCandles(table, false)
        } else {
          tweenTo(dinnerSize, 0, now, { seconds: h.dinner.popSeconds, ease: easeIn })
          context.sound('swish')
        }
      },
    },
  ]

  // 照目前的時間擺好吊飾、火焰、大餐、禮物的大小
  function applySizes() {
    ornamentSizes.forEach((size, i) => {
      const value = valueAt(size, now)
      if (value === shownOrnaments[i]) return
      shownOrnaments[i] = value
      ornaments.setScale(i, value)
    })
    flameSizes.forEach((size, i) => flames.setScale(i, valueAt(size, now)))
    flames.update(now)
    const dinnerScale = valueAt(dinnerSize, now)
    dinner.object.visible = dinnerScale > 0
    dinner.object.scale.setScalar(Math.max(dinnerScale, Number.EPSILON))
    const giftScale = valueAt(giftSize, now)
    gift.object.visible = giftScale > 0
    gift.object.scale.setScalar(Math.max(giftScale, Number.EPSILON))
  }
  applySizes()

  return {
    object,
    interactions,
    clicks: pets.clicks, // 點小狗小貓（spec 18.5）：反應同「摸摸」「戳一戳」
    update(dt, elapsed, { player }) {
      now = elapsed
      pets.update(dt, elapsed, player)
      applySizes()
      confetti.update(dt)
      soot.update(dt)
    },
    dispose() {
      offChimney()
      pets.dispose()
      ornaments.dispose()
      flames.dispose()
      dinner.dispose()
      gift.dispose()
      confetti.dispose()
      soot.dispose()
    },
  }
}
