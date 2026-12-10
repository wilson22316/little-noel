// 遊樂互動（roadmap 階段 7、spec 18）：搭摩天輪、雲霄飛車、旋轉木馬，點路人、動物、房子有反應
// 設施的位置和大小在 outer.js 的 park（雲霄飛車的軌道也是）；這裡是搭乘、列車的速度和點擊的數值
export const rideConfig = {
  boardRadius: 2.2, // 走到上車處多近出現「搭…」的互動提示（公尺）
  lookFollow: 1, // 鏡頭跟著座位轉的程度（1 = 座位轉多少鏡頭就轉多少；拖曳看四周是加在上面）

  // 摩天輪（outer.js park.ferrisWheel）：坐進最靠近底部的車廂，轉 turns 圈自動下來
  ferrisWheel: {
    turns: 1,
    boardZ: 4.8, // 上車處：輪子正前方（朝市區那一面）多遠（公尺，摩天輪自己的座標）
    eye: 1.45, // 眼睛在車廂吊點下面多深（車廂的窗戶那一段）
  },

  // 旋轉木馬（outer.js park.carousel）：坐上離上車處最近的木馬，跟著轉和上下動，轉 turns 圈自動下來
  carousel: {
    turns: 2,
    boardOut: 1.3, // 上車處在平台邊緣再往外多遠（朝廣場中間那一邊）
    eye: { y: 1.12, z: -0.2 }, // 眼睛：木馬原點往上、往後（坐在馬鞍上，柱子在前面）
  },

  // 雲霄飛車（outer.js park.coaster）：沒人搭時定時從車站出發跑一圈；搭乘時從車站出發，跑一圈回站自動下來
  coaster: {
    idleDwell: 8, // 沒人搭時在車站停多久再出發（秒）
    boardDwell: 2, // 坐上去之後多久出發（秒）
    launchAccel: 1.5, // 出站加速（公尺/秒²）
    liftSpeed: 3, // 出站到最高點（鏈條拉上去）的速度（公尺/秒）
    gravity: 9.8,
    friction: 0.08, // 過了最高點之後，每走 1 公尺損失多少高度的能量（公尺）
    minSpeed: 2.5, // 最慢的速度（不會停在坡上）
    brakeDecel: 5, // 回站前煞車的減速（公尺/秒²）
    creepSpeed: 1.2, // 煞車到最後慢慢滑進站的速度
    sampleStep: 0.5, // 軌道每隔幾公尺算一個點（速度、位置、傾斜都查這張表）
    bank: { share: 0.6, max: 28, smooth: 6 }, // 彎道傾斜：照離心力算的角度乘上 share、最多 max 度、前後 smooth 公尺內平均
  },

  // 點東西有反應（spec 18.5）
  clicks: {
    tapMove: 6, // 按下到放開移動不到幾個像素才算「點一下」（超過就是拖曳）
    tapSeconds: 0.5, // 按住超過幾秒不算點一下
    maxDistance: 32, // 人物視角時只算離玩家多遠以內（公尺）；鳥瞰時沒有限制
    minHeight: 0.3, // 點到的地方要比地面高多少才算點到建築（地面的鋪面、道路不算）
    placeRadius: 12, // 一區有好幾個地點時（內圈的三家店），點到離店多近才算那家店
    houseReach: 6.5, // 住宅區：點到的地方離哪一棟的中心多近才算那一棟
    // 路人：停下來轉向你、揮手、頭上冒出一句聖誕問候
    townsfolk: {
      pickRadius: 0.5, // 點擊判定：身體中間的球半徑（乘上身高）
      pickHeight: 0.55, // 球心在身高的多少
      seconds: 3.5, // 停多久（問候顯示多久）
      wave: { arm: -2.6, swing: 0.35, speed: 9 }, // 揮手：右手舉起的角度（弧度，負的是往前往上）、擺動幅度、快慢
      bubbleHeight: 0.35, // 問候框在頭頂上面多高（公尺）
    },
    // 動物：哈士奇跳一下、扭一扭；馴鹿點頭
    husky: { seconds: 1.2, hops: 2, hop: 0.25, wiggle: 0.35, wiggleSpeed: 18 },
    reindeer: { seconds: 1.4, nods: 3, nod: 0.35 },
    // 住宅區其他房子：窗戶燈閃一下、煙囪冒一團煙
    house: {
      flashSeconds: 0.9, // 閃燈多久
      flashes: 2, // 閃幾下
      flashOpacity: 0.9, // 閃燈最亮時的不透明度
      smokeSeconds: 2.4, // 煙飄多久
      puffs: 7, // 一團煙有幾顆
      puffLife: 0.6, // 一顆煙飄的時間佔 smokeSeconds 的比例（其他時間用來一顆接一顆冒出來）
      smokeOpacity: 0.85, // 煙剛冒出來的不透明度
      puffSize: { from: 0.35, to: 1.1 }, // 每顆煙從多大變到多大（公尺）
      rise: 3.2, // 煙往上飄多高
      spread: 0.6, // 煙往四周散開多遠
    },
  },
}
