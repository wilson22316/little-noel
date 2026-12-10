// 玩家狀態：位置與面向由 world 寫入、UI 讀取；UI 的操作（切換視角、傳送、搖桿、互動按鈕、鳥瞰、遊樂設施）透過這裡交給 world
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
    birdsEyeRequest: null, // 鳥瞰（spec 17）：'enter' 進鳥瞰／'leave' 回到人物；world 處理後清成 null（不能進鳥瞰時不理）
    focusTarget: null, // 鳥瞰時點了地名（標籤或地圖）：鏡頭飛過去、打開地點卡片；world 處理後清成 null
    rideRequest: null, // 遊樂設施（spec 18）：設施 id 是坐上去（鳥瞰的卡片按的）、'leave' 是下來；world 處理後清成 null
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
    enterBirdsEye() {
      this.birdsEyeRequest = 'enter'
    },
    leaveBirdsEye() {
      this.birdsEyeRequest = 'leave'
    },
    /** 鳥瞰時點地名：鏡頭飛過去、打開地點介紹卡片（不傳送） */
    focusPlace(placeId) {
      this.focusTarget = placeId
    },
    /** 搭遊樂設施（傳送過去直接坐上去） */
    startRide(rideId) {
      this.rideRequest = rideId
    },
    /** 從遊樂設施下來 */
    leaveRide() {
      this.rideRequest = 'leave'
    },
  },
})
