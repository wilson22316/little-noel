// 3D 世界的狀態：world 寫入、UI 讀取
import { defineStore } from 'pinia'

export const useWorldStore = defineStore('world', {
  state: () => ({
    failed: false, // 3D 畫面無法啟動（例如瀏覽器不支援 WebGL 2）
    fade: 0, // 傳送時的黑幕：0 = 看得到、1 = 全黑（world 每格更新，介面照著畫）
    indoors: null, // 玩家在哪個地點的屋裡（places.js 的 id），屋外是 null（world 寫入，聲音照著換環境音）
    interaction: null, // 現在可以做的互動 { kind, target, name }（spec 4.6，介面照著顯示按鈕），沒有是 null
    driving: null, // 正在駕駛的交通工具（data/vehicles.js 的 id），沒有是 null
    notice: null, // 畫面上的短訊息 { key, params, id }（階段 5：信寄出去了、禮物送到了…；key 對應 ui.js 的 notices，id 每次不同）
    sounds: [], // 要播的音效名稱（world 放進去、聲音每次 tick 拿走；audio.js 的 sfx.cues）
    loading: true, // 一打開時還在載入全部區域（spec 17.6）：黑幕上顯示載入中
    // 鳥瞰（spec 17）
    birdsEye: 'off', // off 人物視角／rising 升上去／on 鳥瞰／returning 飛回人物
    canBirdsEye: false, // 現在能不能進鳥瞰（室內、傳送中、從煙囪進屋時不能），介面照著顯示「鳥瞰」按鈕
    labels: [], // 3D 地名標籤：[{ id, x, y（畫面上的 CSS 像素，標籤底部中間）, shown, opacity }]，鳥瞰中 world 每格更新
    placeCard: null, // 打開的地點介紹卡片（places.js 的 id）；鳥瞰時點地名、點到有地點的建築由 world 打開，介面的關閉按鈕關掉
    welcome: true, // 一打開時的歡迎卡片還開著（介面自己關；鳥瞰的操作提示在卡片裡，這時上方的提示不顯示）
    // 遊樂互動（spec 18）
    ride: null, // 正在搭的遊樂設施 id（ui.js 的 rides.names），沒有是 null
    bubbles: [], // 頭上的對話框：[{ id, text, x, y（畫面上的 CSS 像素，對話框底部中間） }]（路人的聖誕問候）
  }),
  actions: {
    /** 關掉地點介紹卡片 */
    closePlaceCard() {
      this.placeCard = null
    },
  },
})
