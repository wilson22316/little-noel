// 玩家狀態：位置與面向由 world 寫入、UI 讀取；UI 的操作（切換視角、傳送、搖桿、互動按鈕）透過這裡交給 world
import { defineStore } from 'pinia'

export const usePlayerStore = defineStore('player', {
  state: () => ({
    x: 0, // 位置（公尺，北 = -Z、東 = +X）
    z: 0,
    heading: 0, // 面向的方位角（度，0 = 北、順時針）
    view: 'third', // 'third' 第三人稱／'first' 第一人稱
    stick: { x: 0, y: 0 }, // 手機搖桿（右為 +x、往前推為 +y，長度 0～1）
    teleportTarget: null, // 要傳送去的地點 id；world 處理後清成 null
    interactRequest: false, // 按了互動按鈕（上車、下車…）；world 處理後清成 false
  }),
  actions: {
    toggleView() {
      this.view = this.view === 'third' ? 'first' : 'third'
    },
    teleport(placeId) {
      this.teleportTarget = placeId
    },
    /** 做目前畫面上提示的互動（stores.world.interaction） */
    interact() {
      this.interactRequest = true
    },
  },
})
