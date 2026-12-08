// 鏡頭設定（spec 4.1）：第三人稱（預設）與第一人稱
export const cameraConfig = {
  fov: 50, // 垂直視角（度）
  minHorizontalFov: 38, // 水平視角至少幾度：手機直向時自動加大視角，畫面才不會太窄
  near: 0.3, // 最近可見距離（公尺）
  far: 1500, // 最遠可見距離（公尺），要大於天空球半徑

  thirdPerson: {
    distance: 5, // 鏡頭離角色多遠（公尺）
    targetHeight: 1.1, // 鏡頭看向角色的哪個高度（公尺）
    pitch: -14, // 預設俯仰角（度，負的是往下看）
    minPitch: -60, // 最多往下看幾度
    maxPitch: 15, // 最多往上看幾度
    followRate: 0.8, // 移動時鏡頭自動轉到角色後方的速度（0 = 不自動轉）
    groundClearance: 0.4, // 鏡頭最低離地多高（公尺）
  },

  firstPerson: {
    eyeHeight: 1.3, // 眼睛高度（公尺）
    minPitch: -70,
    maxPitch: 70,
  },
}
