// 世界的尺寸與配置（單位：公尺；方位角用度數，0 = 北、順時針）
export const worldConfig = {
  seed: 20261224, // 固定亂數種子：每次產生的島都一樣
  builtPhase: 4, // 目前做到第幾階段：地圖與傳送只列出 phase 不超過這個值的地點

  // 島與海（spec 2.1）：島＋一圈海做成一個圓盤，海的最外圈融進背景色
  islandRadius: 300, // 島的半徑＝海岸線
  seaRadius: 520, // 海的外緣半徑
  seaEdgeFade: 140, // 海的最外圈多寬的範圍漸漸融進背景色
  seaLevel: -0.8, // 海面高度（陸地平地是 0）
  seaSegments: 160, // 海的圓周分段數
  beachWidth: 16, // 海岸線往內多寬開始往下斜到海面
  underwaterReach: 18, // 地面延伸到海岸線外多遠（藏在海面下）
  walkMargin: 1.5, // 離海岸線多近就不能再走（不能走進海裡）
  terrainRadialSegments: 110, // 地面網格：從中心往外的分段數
  terrainAngularSegments: 320, // 地面網格：一圈的分段數

  // 外圈的小丘（市區是平地）
  hills: {
    start: 180, // 從這個半徑開始隆起
    ramp: 30, // 隆起的過渡寬度
    fade: 26, // 接近海灘前多寬的範圍降回平地
    height: 9, // 最高起伏
    scale: 0.018, // 起伏的疏密（越小越平緩）
    octaves: 3, // 雜訊層數
  },

  // 廣場與道路（spec 2.1：3 圈環狀路＋4 條放射路）
  plazaRadius: 24, // 中央聖誕樹廣場的半徑
  plazaSegments: 64, // 廣場圓周分段數
  roadHeight: 0.03, // 道路略高於地面，避免和地面閃爍
  ringRoadSegments: 160, // 環狀路圓周分段數
  ringRoads: [
    { radius: 30, width: 7 }, // 第 1 圈：廣場外圍
    { radius: 80, width: 8 }, // 第 2 圈：內圈與中圈之間
    { radius: 172, width: 8 }, // 第 3 圈：中圈與外圈之間
  ],
  radialRoads: {
    bearings: [0, 90, 180, 270], // 4 條放射路的方位（北、東、南、西）
    width: 7,
    from: 22, // 從廣場邊緣開始
    to: 176, // 接到第 3 圈
  },

  // 各圈地點（建築正面；外圈是區域的原點）所在的半徑：地點位置＝這個半徑＋places.js 的方位角（places.js 寫了 radius 就用它）
  ringRadius: { center: 0, inner: 40, middle: 90, outer: 232 },

  // 起點與傳送落點：落在地點正前方（靠中心那一側），面向地點；傳送動畫在 teleport.js
  spawn: {
    place: 'tree-plaza', // 一開始出現在哪個地點（spec 2.1：中央的聖誕樹廣場）
    centerRadius: 18, // 中心的地點：落在離中心多遠（方位看 places.js 的 angle）
    inset: 7, // 其他地點：落在建築正面往中心多少公尺
    doorInset: 4, // 可以進去的建築：落在大門正前方多少公尺、面向大門
  },

  // 下雪：雪花粒子跟著鏡頭，在鏡頭周圍的方塊裡落下（數量再乘上畫質設定的 snow）
  snow: {
    count: 5000, // 最多幾片
    area: 70, // 鏡頭周圍多大的範圍有雪（正方形邊長）
    height: 36, // 雪落下的高度範圍
    below: 6, // 範圍從鏡頭下方多少開始
    fallSpeed: 1.4, // 平均落下速度（公尺／秒）
    speedVariation: 0.6, // 每片速度的差異（比例）
    drift: 0.8, // 左右飄動的幅度
    driftSpeed: 0.6, // 飄動的快慢
    size: 0.16, // 雪花大小
    edgeFade: 0.25, // 範圍邊緣淡出（佔範圍的比例），鏡頭移動時才不會突然冒出來
    nearFade: { from: 1.5, to: 4 }, // 離鏡頭太近的雪花淡出（公尺），才不會變成擋住畫面的大白點
  },

  // 外圈松樹林（外圈區域的空地和支路不長樹，見 outer.js）
  forest: {
    innerRadius: 184, // 樹林範圍
    outerRadius: 280,
    count: 1500, // 松樹數量上限
    attempts: 20000, // 找位置的嘗試次數
    minSpacing: 5, // 兩棵樹最少相距
    clearingScale: 0.013, // 空地分布的疏密
    clearingThreshold: 0.4, // 雜訊低於這個值的地方是空地
    minScale: 0.7, // 樹的大小範圍
    maxScale: 1.35,
    sectors: 8, // 樹林分成幾塊扇形（看不到的扇形就不畫）
    colliderRadius: 1.2, // 每棵樹的碰撞半徑（會乘上樹的大小）
  },
  // 松樹的外形（大小為 1 時）
  pine: {
    sides: 10, // 圓錐的邊數
    foliageRadius: 3.6,
    foliageHeight: 8.5,
    foliageBase: 1.5, // 樹葉從多高開始
    snowRadius: 1.7, // 樹頂的積雪
    snowHeight: 2.5,
    snowRise: 0.5, // 積雪頂端比樹葉頂端高多少
    trunkRadius: 0.5,
    trunkHeight: 2,
  },
}
