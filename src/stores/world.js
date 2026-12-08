// 3D 世界的狀態：world 寫入、UI 讀取
import { defineStore } from 'pinia'

export const useWorldStore = defineStore('world', {
  state: () => ({
    failed: false, // 3D 畫面無法啟動（例如瀏覽器不支援 WebGL 2）
    fade: 0, // 傳送時的黑幕：0 = 看得到、1 = 全黑（world 每格更新，介面照著畫）
  }),
})
