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

  // 鳥瞰（spec 17）：鏡頭繞著地面上的「注視點」轉；B 鍵或介面按鈕切換
  birdsEye: {
    fov: 45, // 垂直視角（度）
    minHorizontalFov: 58, // 水平視角至少幾度：手機直向時整座島才放得進畫面
    fitMargin: 1.15, // 一打開時整座島放進畫面：島的半徑再乘上這個倍數（留一點邊給上下的介面）
    startPitch: -52, // 一打開時的俯角（度，負的是往下看）
    startPitchPortrait: -66, // 直向畫面（手機）一打開時的俯角：看得比較正上方，島在畫面上比較圓、地名比較不會擠在一起
    enterPitch: -55, // 從人物視角升上去時的俯角
    enterDistance: 150, // 從人物視角升上去時離角色多遠（公尺）
    minPitch: -84, // 最多往下看幾度（接近正上方，不會翻過去）
    maxPitch: -18, // 最少往下看幾度（不會轉到地面以下）
    minDistance: 45, // 最近（公尺，大約看清一區）
    maxDistance: 760, // 最遠（公尺，手機直向也看得到整座島）
    panLimit: 330, // 注視點離島中心最遠幾公尺（不能移出海的範圍）
    perNotch: 0.12, // 滾輪一格改變距離的比例
    keyPanSpeed: 0.8, // WASD 平移：每秒移動「鏡頭距離 × 這個值」公尺
    smoothing: 7, // 鏡頭跟上操作的速度（每秒，越大越快）
    flyDistance: 110, // 點地名時拉近到多遠（公尺；已經比這個近就不動）
    risingSeconds: 1.6, // 從人物升到高空的秒數
    returnSeconds: 1.4, // 飛回人物的秒數
    groundClearance: 4, // 鏡頭最低離地多高（公尺）
    showPlayerAfter: 0.15, // 第一人稱升上去時，進度超過這個比例才畫出角色（一開始鏡頭還在頭裡面）
    hideSnowAfter: 0.3, // 升上去的進度超過這個比例就不畫雪花（雪跟著鏡頭，從高空看是大白點）
    // 霧（spec 17.6）：從注視點再往後多遠開始、多遠完全看不見（公尺，會加上鏡頭距離）
    fog: { near: 240, far: 980 },

    // 角色頭上發光的標記（spec 17.1）：從高空也找得到
    marker: {
      height: 2.4, // 離角色腳底多高（公尺）
      size: 0.7, // 鏡頭很近時的大小（公尺）
      screenScale: 0.03, // 越遠越大：大小至少是「鏡頭距離 × 這個值」，畫面上看起來差不多大
      bob: 0.18, // 上下浮動（相對於大小）
      bobSpeed: 2.4, // 浮動快慢（每秒弧度）
      spin: 1.4, // 旋轉速度（每秒弧度）
    },

    // 3D 地名標籤（spec 17.3）：鳥瞰時才出現
    labels: {
      heights: { center: 31, inner: 12, middle: 15, outer: 20 }, // 各圈的標籤離地多高（公尺）
      minorMaxDistance: 300, // 鏡頭比這個遠（公尺），只顯示大地點（places.js 的 major）
      occludedOpacity: 0.35, // 被地形擋住時的不透明度
      occlusionSteps: 24, // 檢查被地形擋住：從標籤往鏡頭取幾個點
      occlusionCeiling: 50, // 地形最高大約多高（公尺）：往鏡頭的線高過這裡就不會再被擋住
      occlusionReach: 600, // 往鏡頭最多檢查多遠（公尺）
      occlusionInterval: 0.2, // 幾秒檢查一次被地形擋住
    },
  },
}
