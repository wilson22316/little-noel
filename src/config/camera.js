// 鏡頭設定（spec 4.1）：第三人稱（預設）與第一人稱
export const cameraConfig = {
  fov: 50, // 垂直視角（度）
  minHorizontalFov: 38, // 水平視角至少幾度：手機直向時自動加大視角，畫面才不會太窄
  near: 0.3, // 最近可見距離（公尺）
  far: 1500, // 最遠可見距離（公尺），要大於天空球半徑

  thirdPerson: {
    distance: 5, // 一開始鏡頭離角色多遠（公尺）
    targetHeight: 1.1, // 鏡頭看向角色的哪個高度（公尺）
    pitch: -14, // 預設俯仰角（度，負的是往下看）
    minPitch: -60, // 最多往下看幾度
    maxPitch: 15, // 最多往上看幾度
    followRate: 0.8, // 移動時鏡頭自動轉到角色後方的速度（0 = 不自動轉）
    groundClearance: 0.4, // 鏡頭最低離地多高（公尺）

    // 縮放（spec 4.2：電腦滑鼠滾輪、手機雙指捏合）；只有第三人稱有作用
    zoom: {
      min: 2.2, // 最近（公尺）
      max: 10, // 最遠（公尺）
      perNotch: 0.12, // 滾輪每一格改變距離的比例
      smoothing: 12, // 距離跟上滾輪的速度（每秒，越大越快）
    },

    // 室內不能穿牆（spec 7）：鏡頭被牆擋住時拉近
    wallMargin: 0.35, // 鏡頭離牆、地板、天花板至少多遠（公尺）
    wallRecoverRate: 6, // 不再被擋住時，拉回原本距離的速度（每秒）
    hidePlayerWithin: 0.8, // 鏡頭離角色比這個近就不畫角色（公尺），才不會整個畫面被角色擋住
  },

  firstPerson: {
    eyeHeight: 1.3, // 眼睛高度（公尺）
    minPitch: -70,
    maxPitch: 70,
  },
}
