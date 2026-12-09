// 3D 世界的狀態：world 寫入、UI 讀取
import { defineStore } from 'pinia'

export const useWorldStore = defineStore('world', {
  state: () => ({
    failed: false, // 3D 畫面無法啟動（例如瀏覽器不支援 WebGL 2）
    fade: 0, // 傳送時的黑幕：0 = 看得到、1 = 全黑（world 每格更新，介面照著畫）
    indoors: null, // 玩家在哪個地點的屋裡（places.js 的 id），屋外是 null（world 寫入，聲音照著換環境音）
    interaction: null, // 現在可以做的互動 { kind, target, name }（spec 4.6，介面照著顯示按鈕），沒有是 null
    driving: null, // 正在駕駛的交通工具（data/vehicles.js 的 id），沒有是 null
  }),
})
