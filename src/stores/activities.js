// 互動與遊戲化的進度（roadmap 階段 5、spec 16）：world 寫入、UI 讀取，存在 localStorage
// 寫給聖誕老人的信只記封數；信的內容不存，也不會送到任何地方（只在寫信彈窗裡，見 src/ui/LetterDialog.vue）
import { defineStore } from 'pinia'
import { activityConfig, TABLE_STEPS } from '../config/activities.js'

const STORAGE_KEY = 'little-noel:activities'
const TABLE_STEP_COUNT = Object.keys(TABLE_STEPS).length

function noDelivery() {
  return { active: false, delivered: [], homeGift: false }
}

function defaults() {
  return {
    ornaments: 0, // 聖誕樹掛了幾批吊飾（0～activities.js 的 batches）
    mantelCandles: false, // 壁爐檯的蠟燭點著
    table: TABLE_STEPS.empty, // 窗邊餐桌的步驟（TABLE_STEPS）
    lettersSent: 0, // 寄給聖誕老人幾封信（只記封數）
    // 扮聖誕老人送禮（spec 16）：進行中、送到了哪幾戶鄰居（activities.js 挑出來的第幾戶）、手上拿著自己家的禮物
    delivery: noDelivery(),
    rounds: 0, // 送完幾輪（送完過一次，聖誕樹下就多一份禮物）
    // 以下不存：重新整理就重來
    letterOpen: false, // 寫信彈窗打開中（world 在寫信桌打開，UI 關掉）
    holdingLetter: false, // 手上拿著寫好的信（要投進郵筒）
  }
}

const isCount = (value) => Number.isInteger(value) && value >= 0

// 讀取存過的進度；值不合法就用預設值
function load() {
  const result = defaults()
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {}
    if (isCount(saved.ornaments)) result.ornaments = Math.min(saved.ornaments, activityConfig.home.ornaments.batches)
    if (typeof saved.mantelCandles === 'boolean') result.mantelCandles = saved.mantelCandles
    if (isCount(saved.table) && saved.table < TABLE_STEP_COUNT) result.table = saved.table
    if (isCount(saved.lettersSent)) result.lettersSent = saved.lettersSent
    if (isCount(saved.rounds)) result.rounds = saved.rounds
    const d = saved.delivery
    if (d?.active === true && Array.isArray(d.delivered)) {
      const houses = activityConfig.delivery.houses
      const delivered = [...new Set(d.delivered.filter((i) => isCount(i) && i < houses))]
      result.delivery = { active: true, delivered, homeGift: d.homeGift === true && delivered.length === houses }
    }
  } catch {
    // 讀不到或格式壞掉就從頭開始
  }
  return result
}

export const useActivitiesStore = defineStore('activities', {
  state: load,
  actions: {
    /** 關掉寫信彈窗（沒寫完） */
    closeLetter() {
      this.letterOpen = false
    },
    /** 信寫好了：關掉彈窗，手上拿著信（信的內容留在彈窗裡、清掉，這裡不記） */
    finishLetter() {
      this.letterOpen = false
      this.holdingLetter = true
    },
    /** 結束送禮（送禮物的面板上的「結束」；沒有失敗或懲罰，隨時可以再領禮物袋） */
    endDelivery() {
      this.delivery = noDelivery()
    },
  },
})

/** 進度一有變動就存起來（main.js 呼叫一次）；letterOpen、holdingLetter 不存 */
export function persistActivities(store) {
  store.$subscribe((_mutation, state) => {
    const { ornaments, mantelCandles, table, lettersSent, delivery, rounds } = state
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ornaments, mantelCandles, table, lettersSent, delivery, rounds }))
    } catch {
      // 無痕模式等情況可能不能存，不影響遊玩
    }
  })
}
