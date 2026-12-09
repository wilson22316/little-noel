// 小鎮的建築與裝飾（spec 2.2、2.3）：尺寸與數量，單位公尺
// 顏色在 style.js；夜晚的燈光亮度在 time.js；外觀都是程式生成，夠用就好
export const townConfig = {
  zoneLoadDistance: 170, // 玩家離區域的地點多近就開始載入那一區（分區懶載入）

  // 建築共用的小零件
  bulbRadius: 0.13, // 建築上燈串的燈泡大小
  bulbSpacing: 0.55, // 燈泡間距
  haloSize: 2.4, // 壁燈的光暈直徑
  signPixelsPerMeter: 128, // 招牌文字的解析度
  windowLitChance: 0.8, // 住宅的窗戶夜晚有幾成亮燈

  // 中央巨大聖誕樹（spec 2.1）
  tree: {
    sides: 24, // 圓錐邊數
    trunkRadius: 1.3,
    trunkHeight: 3,
    // 樹葉由下往上一層一層：底部半徑、高度、底部離地多高
    tiers: [
      { radius: 9.2, height: 10.5, base: 2.2 },
      { radius: 7, height: 9.2, base: 8.8 },
      { radius: 4.6, height: 7.9, base: 14.5 },
    ],
    ornaments: { count: 70, radius: 0.55 }, // 吊飾
    lights: { count: 260, radius: 0.24, turns: 7, twinkleSpeed: 2.2, twinkleMin: 0.3 }, // 燈串（繞幾圈、閃爍速度、最暗時的亮度）
    star: { outer: 2, inner: 0.85, depth: 0.6, spin: 0.35, halo: 16 }, // 樹頂星星（spin：每秒轉幾弧度）
    gifts: { count: 9, minSize: 0.9, maxSize: 1.6, ring: 7.4 }, // 樹下的禮物（ring：離樹中心多遠）
    curb: { radius: 10.4, tube: 0.42 }, // 樹下的圓形矮牆，也是碰撞範圍
    glow: { radius: 24, height: 0.1 }, // 夜晚廣場地面的暖光（亮度在 time.js 的 treeGlow）
  },

  // 內圈商店（spec 2.2）：正面在 world.js 的 ringRadius.inner，面向廣場
  giftShop: { width: 14, depth: 10, height: 8, ribbonWidth: 1.4, bowRadius: 1.7, bowTube: 0.5 },
  candyShop: { width: 13, depth: 10, height: 7, caneRadius: 0.35, caneHeight: 6.2, lollipopRadius: 1.8 },
  cocoaStand: { width: 7, depth: 5, height: 3.4, mugRadius: 1.3, mugHeight: 2.2 },

  // 住宅區 Brownstone Row（spec 2.3）：沿第 2 圈外側排成弧形、面向中心，放射路兩側空出來
  residential: {
    from: 232, // 弧形的起訖方位角（度）
    to: 308,
    roadGap: 6, // 放射路兩側各空出幾度
    gap: 0.8, // 兩棟之間的空隙
    house: {
      width: 7.5,
      depth: 10,
      floors: 3, // 石階上去之後有幾層樓
      floorHeight: 3.2,
      parlorHeight: 1.6, // 一樓大門比地面高多少（石階的高度）
      stoopSteps: 6, // 石階幾階
      stoopWidth: 1.8,
      stoopRun: 2.4, // 石階往外伸多長
      columnSpacing: 2.3, // 窗戶左右間距
      windowWidth: 1.1,
      windowHeight: 1.8,
      door: { width: 1.3, height: 2.4, depth: 0.15 }, // 大門（自己的家會自動開關）
      // 屋頂的煙囪（階段 5 送禮物）：每棟都有，在自己家壁爐的正上方（interiors.js 的 home.fireplace）
      // width 沿著正面、depth 沿著側牆；height 比屋頂高多少；inset 離右邊側牆多遠；cap 頂端凸出的邊；snow 頂端的積雪
      chimney: { width: 0.9, depth: 1.2, height: 1.6, inset: 0.15, cap: 0.12, capHeight: 0.18, snow: 0.12 },
    },
    streetSign: { height: 3.4, width: 3.4, signHeight: 0.6 }, // 路口的路牌
  },

  // 百種麵包店（spec 2.2）：正面在 ringRadius.middle
  bakery: {
    width: 16,
    depth: 12,
    height: 7.5,
    roofHeight: 4.2,
    loafLength: 6.4,
    door: { width: 2.2, height: 3.1, depth: 0.2 }, // 雙開門，會自動開關
  },

  // 小精靈郵局 Elf Post Office（spec 2.2）：中圈北，蓋在北邊放射路的盡頭（放射路在建築這段斷開）
  postOffice: {
    width: 15,
    depth: 11,
    height: 6.5,
    roofHeight: 3.5,
    door: { width: 2.4, height: 3.2, depth: 0.2 }, // 雙開門，會自動開關
    windows: { x: 4.4, y: 2.4, width: 2.4, height: 2.4 }, // 門兩邊的大窗（x：離中線多遠，y：中心高度）
    tower: { size: 2.6, height: 3, roofHeight: 2.6, clockRadius: 0.8 }, // 屋脊上的鐘樓（鐘面夜晚會亮）
    mailbox: { x: 2.9, out: 1.2, radius: 0.32, height: 1.2 }, // 門口右邊的紅色郵筒（out：離正面多遠）
    parcels: { x: -3, out: 1.1 }, // 門口左邊的包裹堆
  },

  // 超巨大薑餅屋 The Great Gingerbread House（spec 2.2）：中圈南，蓋在南邊放射路的盡頭（放射路在建築這段斷開）
  gingerbread: {
    width: 20,
    depth: 15,
    height: 7.5,
    roofHeight: 7,
    door: { width: 2.8, height: 3.6, depth: 0.25 }, // 巧克力雙開門，會自動開關
    windows: { x: 6, y: 3.2, width: 2.6, height: 3 }, // 門兩邊的窗（x：離中線多遠，y：中心高度；上面有半圓拱）
    cookieMan: { height: 3.7, lift: 0.4 }, // 山牆上的大薑餅人（lift：中心在屋頂高度的哪裡，比例）
    cane: { x: 2.7, out: 1.4, height: 4.4, radius: 0.22 }, // 門口兩根拐杖糖（out：離正面多遠）
    lollipop: { x: 8.2, out: 2.4, height: 3.6, radius: 1.1 }, // 前面兩支大棒棒糖
    gumdrops: { xs: [3.8, 8.6], out: 0.9, radius: 0.75 }, // 牆腳的軟糖矮樹叢（左右對稱）
  },

  // 路燈：沿放射路兩側，和第 1 圈的路口兩側
  streetLights: {
    height: 4.2,
    roadOffset: 1.3, // 離路邊多遠
    radialFrom: 40, // 放射路上的路燈從多遠開始、到多遠、間隔
    radialTo: 160,
    radialSpacing: 20,
    ringClearance: 6, // 離環狀路多近就不放（路口）
    buildingClearance: 3, // 離蓋在放射路上的建築（郵局、薑餅屋）多近就不放
    plazaRingOffset: 15, // 第 1 圈的路燈放在放射路兩側幾度
    colliderRadius: 0.3,
    halo: 3.2, // 光暈直徑
  },
}
