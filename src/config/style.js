// 風格與配色（spec 3）：模型的顏色在這裡，兩種風格共用；風格預設（presets）只換後製、色調、燈光、天空、霧
// 換風格時只改這裡和 src/world/postprocess/，不用改模型
export const styleConfig = {
  // 材質質感（所有程式生成的模型共用）
  surface: {
    roughness: 0.95,
    metalness: 0,
  },

  // 地面與道路
  snowColor: '#f4f7fc', // 雪地
  shoreColor: '#c4d2e6', // 靠近海面的濕雪
  roadColor: '#8f9cbc', // 道路
  plazaColor: '#dcc39c', // 廣場鋪面

  // 松樹
  pineColor: '#2f7d50',
  pineSnowColor: '#f4f7fc',
  trunkColor: '#7a5236',

  // 天空（顏色隨日夜變化，放在 time.js）
  sky: {
    radius: 1200, // 天空球的半徑，要小於鏡頭的 far
    curve: 0.45, // 地平線到天頂的漸層範圍（0～1，越小越快變成天頂色）
  },
  // 夜晚的星星
  stars: {
    density: 150, // 越大星星越小越密
    chance: 0.05, // 每一格出現星星的機率
    size: 0.16, // 星星大小（相對於一格）
    horizonFade: 0.12, // 接近地平線多高的範圍淡出
    color: '#e6edff',
  },

  // 小鎮的建築與裝飾（配色：正紅、寶藍、芥末黃、松綠、金色燈光、冷白雪地）
  town: {
    red: '#d8352b',
    gold: '#f5b82e',
    cream: '#f2e4c6', // 窗框、簷口、窗台
    chimney: '#8f4a3a', // 屋頂的煙囪（磚）
    windowFlash: '#ffd76e', // 點房子時窗戶閃的燈（階段 7）
    chimneySmoke: '#eef0f5', // 點房子時煙囪冒的煙（階段 7）
    door: '#6b3f2a',
    homeDoor: '#f5b82e', // 自己的家的大門（和鄰居不一樣）
    stone: '#c9b79a', // 石階、矮牆
    iron: '#2b2036', // 鐵欄杆、路燈桿
    garland: '#2a7a45', // 花圈、松枝
    darkGlass: '#4a5266', // 沒亮燈的窗戶
    chimney: '#8b5a4a',
    treeGreen: '#2a8a52', // 中央聖誕樹
    ornaments: ['#d8352b', '#f5b82e', '#5b88f0'], // 聖誕樹吊飾
    bulbs: ['#ff4040', '#ffc44d', '#55d4ff', '#80ff70', '#ff80dc'], // 燈串
    star: '#ffd46b', // 樹頂星星
    haloColor: '#ffc46b', // 燈的光暈
    gifts: ['#d8352b', '#3d6fb8', '#f5b82e', '#4c9c66'], // 樹下的禮物
    giftShop: '#cc4134',
    candyShop: '#f7d6dc',
    candyStripes: ['#d8352b', '#f4f7fc'], // 拐杖糖、棒棒糖、遮陽棚
    cocoaStand: '#7a4a32',
    cocoaStripes: ['#7a4a32', '#f2e4c6'],
    mug: '#d8352b',
    cocoa: '#4a2a1c',
    bakery: '#f2e4c6',
    bakeryTrim: '#8a5a44',
    bakeryStripes: ['#8a5a44', '#f2e4c6'],
    bread: '#d99a4e',
    postOffice: '#3d6fb8', // 郵局的寶藍外牆
    postOfficeTrim: '#f2e4c6',
    postBox: '#d8352b', // 郵筒、鐘樓尖頂
    envelope: '#f4f7fc', // 山牆的信封徽章
    waxSeal: '#b82a22',
    clockHands: '#2b2036',
    parcels: ['#b5793f', '#c98d55', '#a06a3a'], // 牛皮紙包裹
    parcelString: '#f4f7fc',
    gingerbread: '#b5793f', // 薑餅屋的牆
    icing: '#fbf7f0', // 糖霜
    chocolate: '#5a3424', // 巧克力門
    candyTiles: ['#f7d6dc', '#cfe8f7', '#fdf0b8', '#d9f2dc', '#e8d5f5'], // 屋頂的粉彩糖片
    gumdrops: ['#d8352b', '#4c9c66', '#f5b82e', '#ff80dc', '#5b88f0'], // 軟糖
    brownstones: ['#8a5a44', '#a4513d', '#cc4134', '#3d6fb8', '#e6ae3f', '#4c9c66'], // 住宅外牆，依序輪流
    gardenShade: 0.82, // 住宅最下面一層（半地下）的牆比較暗
  },

  // 外圈區域（階段 4，spec 2.2）：滑雪場、遊樂園、聖誕樹農場、湖邊小屋、港口
  outer: {
    wood: '#8a5a3c', // 拱門柱子、圍籬、長椅
    darkWood: '#5e3b2a',
    archGarland: '#2a7a45', // 拱門上的松枝
    stone: '#9aa0ac', // 石頭基座、煙囪
    // 滑雪場
    lodge: '#7a4a32', // 山腳小木屋的木牆
    lodgeTrim: '#f2e4c6',
    liftSteel: '#5b6577', // 纜車的支柱、站
    liftCable: '#2b2036',
    liftChair: '#d8352b',
    liftSeat: '#3d6fb8',
    pisteMarkers: ['#e8572a', '#2b2036'], // 滑雪道兩側的標示桿（輪流）
    skier: { jacket: ['#d8352b', '#3d6fb8', '#f5b82e'], pants: '#2b2036', helmet: '#f4f7fc', skis: '#f5b82e', skin: '#e3b08c' },
    snowman: { snow: '#f4f7fc', coal: '#2b2036', carrot: '#f08a24', scarf: '#d8352b', hat: '#2b2036' },
    // 遊樂園
    parkPlaza: '#ead8c4', // 廣場鋪面
    wheelFrame: '#f4f7fc', // 摩天輪的鋼架
    wheelHub: '#d8352b',
    gondolas: ['#d8352b', '#3d6fb8', '#f5b82e', '#4c9c66', '#ff80dc'], // 車廂（輪流）
    gondolaRoof: '#f4f7fc',
    canopyStripes: ['#d8352b', '#f4f7fc'], // 旋轉木馬的頂棚
    carouselGold: '#f5b82e', // 平台、柱子
    carouselBase: '#3d6fb8',
    horses: ['#f4f7fc', '#f7d6dc', '#cfe8f7', '#fdf0b8'], // 木馬（輪流）
    saddle: '#d8352b',
    boothStripes: [['#3d6fb8', '#f4f7fc'], ['#d8352b', '#f5b82e']], // 攤位的遮陽棚（每個攤位一組）
    booth: '#f2e4c6',
    // 雲霄飛車（階段 7）：紅色軌道、白色支柱
    coasterTrack: '#d8352b',
    coasterTie: '#9e2620',
    coasterSupport: '#f4f7fc',
    coasterCars: ['#f5b82e', '#2f7d50', '#3d6fb8', '#f5b82e'], // 每一節車身（第一節在前面）
    coasterChassis: '#2b2036',
    coasterSeat: '#f2e4c6',
    coasterBar: '#f5b82e',
    stationRoof: '#d8352b',
    stationPlatform: '#c9a77a',
    // 聖誕樹農場
    barn: '#b8352b',
    barnTrim: '#f4f7fc',
    barnRoof: '#5b4a42',
    firGreen: '#2f7d50', // 田裡的聖誕樹
    firShade: '#256a43', // 下層比較暗
    net: '#d9c9a0', // 綁樹的網子
    // 湖邊小屋
    ice: '#a9cdea', // 結冰的湖面
    iceSnow: '#eef4fa', // 冰上的積雪
    logs: '#7a4a32', // 木屋的原木
    logEnds: '#c99a6a', // 原木的切面
    firewood: '#a06a3a',
    boat: '#3d6fb8', // 結凍的小船
    fire: '#ff9a3a', // 火堆（夜晚會亮）
    // 港口
    office: '#4f7da3', // 港務所的木牆
    officeTrim: '#f4f7fc',
    officeRoof: '#2f4a66',
    deck: '#9a7a56', // 碼頭木板
    pilings: '#5e4632', // 碼頭的木樁
    rope: '#e2d2b0',
    bollard: '#2b2036',
    crates: ['#b5793f', '#c98d55', '#a06a3a'],
    barrel: '#7a4a32',
    rocks: '#8d93a0', // 燈塔的礁石
    lighthouseStripes: ['#d8352b', '#f4f7fc'],
    lighthouseCap: '#2b2036',
    hulls: { fishing: '#d8352b', sail: '#3d6fb8', dinghy: '#4c9c66' }, // 船身
    boatDeck: '#c9a77a',
    boatCabin: '#f4f7fc',
    sailCloth: '#f4f1e8',
    mast: '#8a5a3c',
  },

  // 室內（spec 7）：會亮的窗戶、燈、燈串顏色在 time.js
  interiors: {
    trim: '#f2e4c6', // 線板、門框、窗框
    ceiling: '#f4ecdc',
    wood: '#8a5a44', // 家具的木頭
    darkWood: '#5e3b2a',
    brass: '#d9a441', // 門把、燭台
    candle: '#f6efe0', // 還沒點的蠟燭
    flames: ['#ff7a1a', '#ffb43a', '#ffe08a'], // 火焰：外、中、內
    log: '#6b3f2a',
    soot: '#2b2036', // 爐口裡面
    gifts: ['#d8352b', '#3d6fb8', '#f5b82e', '#4c9c66'],
    treeGreen: '#2a8a52',
    treeSkirt: '#d8352b',
    star: '#ffd46b',
    home: {
      floor: ['#9a6a45', '#8a5d3c', '#a5744d'], // 木地板，輪流的木條
      wallpaper: ['#2f6b4f', '#2a6147'], // 深松綠條紋壁紙
      wainscot: '#7a4e34',
      brick: '#a4513d', // 火爐的磚牆
      mantel: '#f2e4c6',
      hearth: '#c9b79a',
      rug: ['#c0392b', '#e8c46a'],
      sofa: '#3d6fb8',
      cushion: '#e8b23a', // 寵物墊
      stockings: ['#d8352b', '#f4f7fc'], // 襪子、襪口
      garland: '#2a7a45',
      tableCloth: '#f4f7fc',
    },
    bakery: {
      floor: ['#f2e4c6', '#8a5a44'], // 格子地磚
      wallpaper: ['#f6eedb', '#efe2c8'],
      wainscot: '#e2d2b0',
      counter: '#8a5a44',
      counterTop: '#f4f1e8',
      brick: '#b5614a', // 磚窯
      bread: ['#d99a4e', '#c27f3a', '#e8b76a', '#a8642c'], // 麵包烤色
      register: '#d8352b',
      pastry: ['#f7d6dc', '#f5b82e', '#7a4a32'],
    },
    postOffice: {
      floor: ['#d8c9a3', '#33568f'], // 格子地磚
      wallpaper: ['#e9eef6', '#dde5f1'], // 淡藍條紋壁紙
      wainscot: '#2f5a99',
      counter: '#5e3b2a',
      counterTop: '#f4f1e8',
      pigeonholes: '#8a5a44', // 分信格
      letters: ['#f4f7fc', '#f2e4c6', '#fbe7b0', '#f7d6dc'], // 信封
      parcels: ['#b5793f', '#c98d55'],
      stove: '#2b2036', // 鐵爐
      stamp: '#d8352b', // 郵戳的印台
      ink: '#1d1a26',
      paper: '#f6efe0',
      quill: '#f4f7fc',
      santaMailbox: '#d8352b', // 階段 5 的 "Letters to Santa" 郵筒
      santaTrim: '#f5b82e',
      gifts: ['#d8352b', '#3d6fb8', '#f5b82e', '#4c9c66'], // 包禮物的桌上
      ribbon: '#f5b82e',
    },
    gingerbread: {
      floor: ['#5a3424', '#c98d55'], // 巧克力和焦糖色的格子地磚
      wallpaper: ['#c98d55', '#bd8048'], // 薑餅色條紋
      wainscot: '#5a3424',
      trim: '#fbf7f0', // 線板是糖霜
      ceiling: '#f6e7d0',
      counter: '#7a4a32',
      counterTop: '#fbf7f0',
      jar: '#cfe8f7', // 玻璃罐
      jarLid: '#d8352b',
      plate: '#f4f7fc',
      cookies: ['#c98d55', '#b5793f', '#e0b07a'],
      chocolate: '#4a2a1c', // 壁爐
      chocolateTrim: '#7a4a32',
      table: '#f7d6dc', // 裝飾餅乾的長桌（草莓糖霜）
      tableLegs: '#fbf7f0',
      sprinkles: ['#d8352b', '#4c9c66', '#f5b82e', '#5b88f0', '#ff80dc'],
    },
  },

  // 互動與遊戲化（階段 5，spec 16）：吊飾、大餐、毛線球、禮物、信、送禮的光柱
  activities: {
    ornaments: ['#d8352b', '#f5b82e', '#3d6fb8', '#f4f7fc', '#4c9c66'], // 聖誕樹的吊飾球（輪流）
    ornamentCap: '#d9a441', // 吊飾頂端的金屬蓋
    yarn: '#d8352b', // 毛線球
    yarnStrand: '#f07a6a', // 纏在球上的毛線
    dinner: {
      platter: '#f4f7fc', // 盤子
      turkey: '#c27f3a', // 烤火雞
      bone: '#f2e4c6', // 雞腿骨的紙套
      pudding: '#5a3424', // 聖誕布丁
      icing: '#fbf7f0',
      holly: '#2a7a45', // 冬青葉
      berry: '#d8352b',
      drink: '#b82a22', // 杯子裡的飲料
      glass: '#e8eef6',
      cookie: '#c98d55',
    },
    gift: { box: '#3d6fb8', ribbon: '#f5b82e' }, // 手上拿的、放在樹下的禮物
    dropGifts: [
      { box: '#d8352b', ribbon: '#f5b82e' },
      { box: '#4c9c66', ribbon: '#f4f7fc' },
      { box: '#f5b82e', ribbon: '#d8352b' },
      { box: '#3d6fb8', ribbon: '#f4f7fc' },
    ], // 丟進煙囪的禮物（輪流）
    envelope: '#f4f7fc', // 給聖誕老人的信
    seal: '#b82a22', // 封蠟
    beacon: '#ffd46b', // 煙囪上方的光柱
    soot: ['#3a3640', '#6b6570', '#f4f7fc'], // 從煙囪下來時噴出的煤灰和雪
  },

  // 雪花
  snowflakeColor: '#ffffff',
  snowflakeOpacity: 0.9,

  // 鳥瞰（spec 17.1）：角色頭上的標記
  birdsEye: {
    marker: '#ffd46b', // 金色菱形
    markerHalo: '#ffc46b', // 光暈
  },

  // 風格預設（spec 3、17.5）：設定彈窗的「風格」存的是這裡的 id，第一次進來用 defaultPreset
  // toneMapping：色調映射 'aces'（較柔和、偏暗）或 'neutral'（保留飽和的顏色）
  // post：後製（src/world/postprocess/）的參數，中、高畫質才有；inkAmount 是 0 時高畫質也不多畫法線圖
  // day、night：覆寫 time.js 白天、夜晚的數值（燈光、天空、霧、海、窗戶…），沒寫的照 time.js
  defaultPreset: 'toy',
  presets: {
    // 明亮玩具鎮（階段 6 的預設）：參考 christmas-game.pages.dev 夜晚的感覺：雪地亮白帶藍、深寶藍天空、飽和的顏色、鮮明的金色燈光
    toy: {
      toneMapping: 'neutral',
      post: {
        ink: '#1f2a48',
        inkAmount: 0, // 不畫墨線
        inkWidth: 1,
        inkBreakup: 0,
        depthEdge: { from: 0.04, to: 0.12 },
        normalEdge: { from: 0.3, to: 0.75 },
        inkFade: { from: 120, to: 320 },
        saturation: 1.12,
        grain: 0, // 沒有紙紋
        mottle: 0,
        vignette: 0.1,
      },
      day: {
        skyTop: '#5ea8f0',
        skyHorizon: '#d6ecff',
        skyBottom: '#bcdcf7',
        seaColor: '#3f86d6',
        ambientSky: '#eef3ff',
        ambientGround: '#9fa8b8',
        ambientIntensity: 1.9,
        sunColor: '#fff4e0',
        sunIntensity: 2.6,
        exposure: 0.95,
      },
      night: {
        skyTop: '#0a2470',
        skyHorizon: '#173b8c',
        skyBottom: '#123180',
        seaColor: '#1a3f94',
        ambientSky: '#c4cdf0',
        ambientGround: '#55608f',
        ambientIntensity: 2.4,
        sunColor: '#dce4ff',
        sunIntensity: 1,
        exposure: 1,
        windowColor: '#ffcf6a',
        lampColor: '#ffe2a0',
        haloOpacity: 0.9,
        treeGlow: 0.45,
      },
    },
    // 紙上雪光小鎮（階段 1～5）：細墨線、紙張顆粒、飽和度、四角變暗；燈光照 time.js
    paper: {
      toneMapping: 'aces',
      post: {
        ink: '#1f2a48', // 墨線顏色
        inkAmount: 0.42, // 墨線濃度
        inkWidth: 1, // 墨線取樣距離（CSS 像素，越大線越粗）
        inkBreakup: 0.45, // 墨線深淺不一的程度（像手畫）
        depthEdge: { from: 0.04, to: 0.12 }, // 深度變化（相對）多少開始畫線、多少畫滿
        normalEdge: { from: 0.3, to: 0.75 }, // 表面轉折多少開始畫線、多少畫滿（高畫質才有）
        inkFade: { from: 120, to: 320 }, // 墨線在多遠開始變淡、多遠消失（公尺）
        saturation: 1.1, // 飽和度
        grain: 0.07, // 紙張顆粒
        mottle: 0.02, // 紙張的大片深淺
        vignette: 0.15, // 四角變暗
      },
      day: {},
      night: {},
    },
  },

  // 招牌（場景裡的名稱用英文，spec 12）
  signs: {
    shop: { weight: 'bold', family: 'Georgia, "Times New Roman", serif', background: '#2b2036', border: '#f5b82e', text: '#ffd46b' },
    street: { weight: 'bold', family: 'Arial, Helvetica, sans-serif', background: '#2f6b45', border: '#f4f7fc', text: '#f4f7fc' }, // 紐約街牌的綠色
    chalk: { weight: 'bold', family: 'Georgia, "Times New Roman", serif', background: '#2f3a33', border: '#8a5a44', text: '#f4f1e8' }, // 麵包店的黑板
  },
}
