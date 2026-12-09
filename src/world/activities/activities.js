// 互動與遊戲化（roadmap 階段 5、spec 16）：把各處的互動接起來
// - createActivityContext：室內（家、郵局）的互動要用的東西：進度（stores.activities）、設定、音效、短訊息、事件
// - createActivities：玩家拿著的東西（信、禮物、背上的禮物袋）和送禮物：
//   坐飛天雪橇飛到發光的煙囪上方「丟禮物進煙囪」，鄰居都送完後從自己家的煙囪進屋，把最後一份放在聖誕樹下
//   （自己家的煙囪平常也可以進：飛到自己家上方就有「從煙囪進屋」）
// 光柱和丟禮物的動畫在 delivery.js，送禮進行中才載入
import { activityConfig } from '../../config/activities.js'
import { brownstoneRow } from '../layout.js'
import { createEnvelopeModel, createGiftBoxModel, createSackModel } from './props.js'

const HALF = 0.5
const UPRIGHT = Math.PI / 2 // 信拿在手上是立著的

/**
 * @param {{ world: object, settings: object, activities: object }} stores main.js 傳進來的 Pinia store
 */
export function createActivityContext(stores) {
  let noticeId = 0
  const listeners = new Map() // 事件名稱 → Set<function>
  return {
    state: stores.activities, // 進度（stores/activities.js）：互動直接改它
    settings: stores.settings,
    /** 播音效（audio.js 的 sfx.cues 裡的名稱） */
    sound(name) {
      const queue = stores.world.sounds
      if (queue.length < activityConfig.soundQueue) queue.push(name)
    },
    /** 畫面上的短訊息（ui.js 的 notices 裡的 key；params 換掉文字裡的 {名稱}） */
    notice(key, params = {}) {
      noticeId += 1
      stores.world.notice = { key, params, id: noticeId }
    },
    /** 聽某個事件（例如 chimney：從煙囪進屋）；回傳取消的函式 */
    on(name, listener) {
      if (!listeners.has(name)) listeners.set(name, new Set())
      listeners.get(name).add(listener)
      return () => listeners.get(name).delete(listener)
    },
    emit(name) {
      for (const listener of listeners.get(name) ?? []) listener()
    },
  }
}

/**
 * @param {object} options
 * @param {THREE.Scene} options.scene
 * @param {object} options.context createActivityContext 的回傳
 * @param {{ position: THREE.Vector3 }} options.player 玩家（駕駛中是交通工具上的位置）
 * @param {() => void} options.enterChimney 從自己家的煙囪進屋（index.js：淡出、站到火爐前、淡入）
 */
export function createActivities({ scene, context, player, enterChimney }) {
  const d = activityConfig.delivery
  const state = context.state

  // 送禮物的房子：從鄰居裡平均挑 houses 戶，最後是自己的家
  const row = brownstoneRow()
  const home = row.find((house) => house.home)
  const neighbours = row.filter((house) => !house.home)
  const targets = Array.from({ length: d.houses }, (_, i) => neighbours[Math.round(((i + HALF) * neighbours.length) / d.houses - HALF)])
  const dropPoints = targets.map((house, i) => ({ kind: 'dropGift', target: 'chimney', x: house.chimney.x, z: house.chimney.z, run: () => dropGift(i) }))
  const homePoint = { kind: 'chimney', target: 'homeChimney', x: home.chimney.x, z: home.chimney.z, run: () => enterChimney() }

  // 光柱、丟禮物的動畫：送禮進行中才載入
  let visuals = null
  let visualsLoading = null
  function loadVisuals() {
    visualsLoading = import('./delivery.js')
      .then((module) => {
        visuals = module.createDeliveryVisuals({ targets, home })
        scene.add(visuals.object)
      })
      .catch((error) => console.error('送禮物的光柱載入失敗（照樣可以送禮物，只是看不到光柱）：', error))
  }

  function dropGift(i) {
    const delivery = state.delivery
    if (!delivery.active || delivery.delivered.includes(i)) return
    delivery.delivered.push(i)
    const done = delivery.delivered.length
    context.sound('drop')
    const arrived = () => {
      context.sound('gift')
      if (done >= targets.length) context.notice('homeNext')
      else context.notice('giftDelivered', { done, total: targets.length + 1 })
    }
    if (visuals) visuals.drop(i, player.position, arrived)
    else arrived()
  }

  // 玩家拿著的東西：一開始就建好，要拿的時候掛到玩家外觀上（換裝重建外觀後重新掛上）
  const carried = { sack: createSackModel(), letter: createEnvelopeModel(), gift: createGiftBoxModel(activityConfig.carry.giftSize) }
  carried.letter.object.rotation.x = UPRIGHT
  carried.gift.object.position.y = -carried.gift.height / 2 // 抱著的時候盒子中間對齊手

  function hold(prop, anchor, wanted) {
    if (wanted && prop.object.parent !== anchor) anchor.add(prop.object)
    else if (!wanted && prop.object.parent) prop.object.removeFromParent()
  }

  let kept = null // skyPoint 上一次給的互動點

  return {
    /** 兩手抱著東西（信、自己家的禮物）：玩家外觀的手不擺動 */
    get holding() {
      return state.holdingLetter || state.delivery.homeGift
    },

    /**
     * 駕駛飛天雪橇時的互動：發光的煙囪上方「丟禮物進煙囪」、自己家上方「從煙囪進屋」；都不在附近是 null
     * @param {{ x: number, z: number }} position 雪橇的位置
     */
    skyPoint(position) {
      const distanceTo = (point) => Math.hypot(position.x - point.x, position.z - point.z)
      const open = state.delivery.active ? dropPoints.filter((point, i) => !state.delivery.delivered.includes(i)) : []
      const available = [...open, homePoint]
      let best = null
      let bestDistance = Infinity
      for (const point of available) {
        const distance = distanceTo(point)
        if (distance < (point === homePoint ? d.chimneyRadius : d.skyRadius) && distance < bestDistance) {
          best = point
          bestDistance = distance
        }
      }
      // 附近沒有新的煙囪：剛剛出現的那個飛過頭一點還留著（雪橇停不下來，手機上也來得及按）
      if (!best && available.includes(kept) && distanceTo(kept) < d.skyKeep) best = kept
      kept = best
      return best
    },

    /** 從煙囪進屋之後（index.js 把玩家放到火爐前面時）：鄰居都送完了就拿起自己家的禮物 */
    arrivedByChimney() {
      const delivery = state.delivery
      context.emit('chimney')
      context.sound('chimney')
      if (delivery.active && delivery.delivered.length >= targets.length && !delivery.homeGift) {
        delivery.homeGift = true
        context.notice('homeArrived')
      }
    },

    /**
     * 每格
     * @param {object} options
     * @param {object} options.playerModel 玩家外觀（anchors 掛拿著的東西）
     */
    update(dt, elapsed, { playerModel }) {
      const delivery = state.delivery
      hold(carried.sack, playerModel.anchors.back, delivery.active)
      hold(carried.gift, playerModel.anchors.hands, delivery.homeGift)
      hold(carried.letter, playerModel.anchors.hands, state.holdingLetter && !delivery.homeGift)
      if (delivery.active && !visualsLoading) loadVisuals()
      visuals?.update(dt, elapsed, {
        active: delivery.active,
        delivered: delivery.delivered,
        homeNext: delivery.active && delivery.delivered.length >= targets.length && !delivery.homeGift,
      })
    },
  }
}
