// 外圈區域（spec 2.2、roadmap 階段 4）：雪山滑雪場、遊樂園、聖誕樹農場、湖邊小屋、港口；單位公尺、時間秒
// 每一區用自己的座標：原點在 places.js 的位置，+Z 朝向中心、-Z 朝外，從中心往外看 +X 在右手邊
// facing：建築或物件的正面朝哪裡（度，0 = 朝 +Z（中心）、90 = 朝 +X）
// 顏色在 style.js 的 outer；外觀都是程式生成，夠用就好
export const outerConfig = {
  zoneLoadDistance: 170, // 玩家離區域的地點多近就開始載入（和市區一樣）
  landmarkLoadDistance: 600, // 大型地標（摩天輪）：整座島都看得到，所以從這麼遠就載入（spec 2.5）

  // 入口的拱門（滑雪場、遊樂園、農場共用）：柱子之間的寬度、高度，上面的招牌
  arch: { width: 9, height: 5.2, postRadius: 0.28, signWidth: 6.6, signHeight: 1.15 },

  clearingBlend: 12, // 空地邊緣多寬的範圍從平地漸漸變回小丘
  treeMargin: 2, // 松樹離空地、支路邊緣至少多遠
  // 從第 3 圈接到各區的支路（終點在區域的原點）：起點是第 3 圈的外緣
  spur: { from: 176, width: 6, flatMargin: 2 }, // flatMargin：路兩側再多寬的地也是平的

  // 雪山滑雪場 Snowcap Slopes（北）：地形隆起的雪山（走得上去）、雙人纜車、滑雪道、山腳的小木屋
  ski: {
    // 空地（地形不起伏、沒有松樹）：山腳的平地，加上纜車和滑雪道經過的地方
    clearings: [
      { x: 0, z: 4, radius: 26 },
      { x: -10, z: -16, radius: 7 },
      { x: -10, z: -26, radius: 7 },
      { x: -8, z: -35, radius: 7 },
      { x: 14, z: -14, radius: 5 },
      { x: 13, z: -26, radius: 5 },
      { x: 12, z: -36, radius: 5 },
    ],
    // 雪山：橢圓形的山，along 是朝外方向的半徑、across 是左右方向的半徑；power 越大山腳越平、山頂越尖
    mountain: {
      power: 1.5,
      treeline: 8, // 山上比這個高度（公尺）高的地方不長松樹：山上半部是整片雪，遠遠就看得出是雪山
      peaks: [
        { x: 6, z: -46, along: 40, across: 56, height: 38 }, // 主峰
        { x: -34, z: -38, along: 30, across: 32, height: 22 }, // 西側的小峰
      ],
    },
    // 雙人纜車：從山腳的站往上拉到山頂附近的站，椅子沿著纜繩繞圈
    lift: {
      bottom: { x: 14, z: -2 },
      top: { x: 10, z: -40 },
      cableHeight: 4.6, // 纜繩在兩端的站離地多高
      gauge: 2.4, // 上行、下行兩條纜繩的間距
      towers: [0.25, 0.5, 0.75], // 中間的支柱在哪裡（佔全長的比例）
      chairs: 12,
      speed: 1.6, // 椅子移動的速度（公尺/秒）
      hanger: 2.2, // 椅子吊在纜繩下面多長
      station: { width: 5, depth: 4, height: 5.6 }, // 兩端的站（有屋頂的棚子；height 是屋頂底部的高度，要比纜繩高）
    },
    // 滑雪道：沿著這幾個點從山頂到山腳（兩側插標示桿），有幾個人在上面滑
    piste: {
      path: [
        { x: -8, z: -38 },
        { x: -11, z: -26 },
        { x: -9, z: -14 },
        { x: -6, z: -6 },
      ],
      width: 9,
      markerSpacing: 5, // 標示桿的間距
      skiers: 3,
      runSeconds: 11, // 一個人從山頂滑到山腳幾秒
      weave: 2.4, // 左右 S 形滑的幅度
      weaves: 4, // 一趟左右擺幾次
    },
    lodge: { x: -15, z: 6, facing: 90, width: 12, depth: 9, height: 3.4, roofHeight: 6.5 }, // 山腳的小木屋（facing：正面朝 +X，面向支路）
    arch: { z: 1.5 }, // 入口的拱門
    snowman: { x: 6, z: 9 },
    lamps: [
      { x: -5, z: 10 },
      { x: 5, z: -4 },
      { x: -5, z: -4 },
    ],
  },

  // 遊樂園 Twinkle Park（東北）：摩天輪（大型地標，另外載入）、旋轉木馬、攤位、燈串
  park: {
    clearings: [
      { x: 0, z: -14, radius: 34 },
      { x: 47, z: -16, radius: 24 }, // 階段 7：雲霄飛車的空地（往港口那一邊加大）
    ],
    arch: { z: 1.5 },
    plaza: { x: 0, z: -14, radius: 16 }, // 鋪面的廣場
    tree: { x: 0, z: -14, height: 6, bulbs: 36, turns: 3.5 }, // 廣場中間的聖誕樹（bulbs：繞著樹的燈泡數、turns：繞幾圈）
    lampRing: { radius: 8, count: 6, sag: 0.5 }, // 聖誕樹四周一圈路燈，燈串一盞接一盞（sag：燈串中間下垂多少）
    ferrisWheel: {
      x: -15,
      z: -30,
      radius: 12, // 輪子的半徑（到車廂吊點）
      hub: 14.5, // 輪軸離地多高
      spokes: 12, // 輻條和車廂數
      speed: 0.12, // 轉速（弧度/秒）
      gondola: { width: 1.6, height: 1.7, depth: 1.4, drop: 1.2 }, // 車廂：大小、吊在輪框下多遠
      legSpread: 6, // 支架兩腳在地面離中線多遠（左右）
      bulbsPerSpoke: 4, // 每根輻條上的燈泡
      rimBulbs: 60, // 輪框上的燈泡
    },
    carousel: {
      x: 17,
      z: -17,
      radius: 6,
      platform: 0.5, // 平台高度
      canopyHeight: 4.6, // 頂棚的高度
      canopyRise: 2, // 頂棚尖端再高多少
      horses: 10,
      speed: 0.45, // 轉速（弧度/秒）
      bob: 0.35, // 木馬上下的幅度
      bobSpeed: 2.2, // 上下的快慢（弧度/秒）
      canopyBulbs: 28, // 頂棚邊緣的燈泡
    },
    booths: [
      { x: -9, z: -4, facing: 90, sign: 'tickets' }, // 售票亭（sign：places.js 的 signs 裡的哪一個）
      { x: 9, z: -4, facing: -90, sign: 'popcorn' },
    ],
    booth: { width: 3, depth: 2.4, height: 2.6 },
    // 雲霄飛車（階段 7，spec 18.3）：x、z 是整座雲霄飛車的原點（遊樂園的座標），軌道的點用雲霄飛車自己的座標（方向同遊樂園）
    coaster: {
      x: 47,
      z: -16,
      // 軌道經過的點（列車照這個順序跑、最後接回第一個點）：x、z、h（軌道面離地多高）
      // 車站在西邊（朝遊樂園中間），出站往北 → 右轉爬坡往東 → 最高點右轉往南俯衝 → 南邊兩個小坡往西 → 右轉煞車進站
      track: [
        { x: -14, z: 9, h: 0.9 },
        { x: -14, z: 1, h: 0.9 },
        { x: -14, z: -5, h: 0.9 },
        { x: -13, z: -10, h: 1.4 },
        { x: -9, z: -13, h: 2.2 },
        { x: -4, z: -13.5, h: 4.5 },
        { x: 3, z: -13.5, h: 9.5 },
        { x: 8, z: -13.5, h: 13.5 },
        { x: 11.5, z: -13, h: 14.2 },
        { x: 14.5, z: -10.5, h: 13.2 },
        { x: 15, z: -5, h: 9 },
        { x: 15, z: 1, h: 2.6 },
        { x: 14.5, z: 6, h: 2.2 },
        { x: 12, z: 11.5, h: 4.5 },
        { x: 6, z: 13.5, h: 8 },
        { x: 0, z: 13.5, h: 3.2 },
        { x: -5, z: 13.5, h: 6 },
        { x: -10, z: 13, h: 3 },
        { x: -13.5, z: 12, h: 1.3 },
      ],
      stop: { x: -14, z: -3 }, // 列車停在車站時，第一節車在哪裡
      gauge: 1, // 兩條軌道的間距
      rail: 0.07, // 軌道粗細（半徑）
      spine: { drop: 0.35, radius: 0.16 }, // 軌道下面的主樑：在軌道面下面多深、半徑
      tieSpacing: 1, // 枕木間距
      tie: { height: 0.08, depth: 0.14, overhang: 0.16 },
      support: { spacing: 4, radius: 0.18, minHeight: 1.6, colliderRadius: 0.35 }, // 白色支柱：沿著軌道每隔幾公尺一根、軌道比 minHeight 高才立
      lowClearance: 2.3, // 軌道比這個低的地方擋人（走不過去），高的地方不擋
      lowColliderSpacing: 1.5,
      lowColliderRadius: 0.9,
      cars: 4, // 一列幾節
      carSpacing: 2, // 前後兩節的間距（公尺）
      // 車站：平台在軌道西邊（上車那一側），屋頂蓋住平台和軌道
      station: {
        from: 9.5, // 沿著軌道（雲霄飛車座標的 z）從哪裡到哪裡
        to: -5.5,
        platform: { width: 2.4, height: 0.95 }, // 平台寬（往西）、高
        roof: { height: 4.2, thickness: 0.25, overhang: 0.5, snow: 0.12 },
        post: 0.14, // 柱子半徑
        posts: 3, // 每一邊幾根柱子
        steps: 3, // 平台往西的台階數
        stepRun: 0.4, // 每階的深度
        sign: { width: 4.2, height: 0.8 },
        boardOut: 1.5, // 上車處在台階外面多遠
      },
    },
  },

  // 聖誕樹農場 Evergreen Tree Farm（西北）：一排排的聖誕樹、紅色穀倉、木頭圍籬
  treeFarm: {
    clearings: [{ x: -2, z: -16, radius: 33 }],
    arch: { z: 1.5 },
    fence: { z: 1.5, from: 4.5, to: 22, height: 1.2, postSpacing: 2.5 }, // 入口兩側的圍籬（from、to：離中線多遠）
    barn: { x: -16, z: -10, facing: 90, width: 10, depth: 12, height: 4.4, roofHeight: 4.2 }, // 穀倉（正面朝 +X，面向中間的走道）
    // 聖誕樹田：排成格子；x、z 是最靠近入口那一角的那棵樹，往 +X、-Z 排
    fields: [
      { x: 5, z: -5, columns: 5, rows: 7 }, // 走道右邊
      { x: -26, z: -22, columns: 5, rows: 4 }, // 穀倉後面
    ],
    treeSpacing: 4.5,
    tree: { minScale: 0.7, maxScale: 1.25, jitter: 0.6, colliderRadius: 0.55 }, // jitter：每棵樹位置的隨機偏移；colliderRadius：大小為 1 時的碰撞半徑
    // 穀倉前用網子綁好、靠在架子上的樹：x 是離穀倉正面多遠的那一排，zs 是每棵的位置（避開穀倉門）
    nettedTrees: { x: -8, zs: [-5.6, -7, -13, -14.4], height: 2.2, radius: 0.42, lean: 0.25 },
  },

  // 湖邊小屋 Frosty Lake Cabin（西南）：結冰的湖（走得上去）、木屋、碼頭、結凍在冰裡的小船
  lakeCabin: {
    clearings: [{ x: 0, z: -14, radius: 34 }],
    lake: { x: 8, z: -24, radius: 19, shore: 4, level: -0.6 }, // 湖：半徑、岸邊斜坡寬度、冰面高度
    cabin: { x: -14, z: -10, facing: 123, width: 8, depth: 6.5, height: 3, roofHeight: 3 }, // 木屋（正面朝向湖）
    dock: { angle: 290, from: 24, length: 13, width: 2.2, height: 0.25, postSpacing: 2.6 }, // 碼頭：從湖心看在哪個方位（度，0 = +Z、90 = +X）、從離湖心多遠（岸上的平地）開始往湖心伸出、高出岸邊多少；走得上去
    rowboat: { angle: 262, distance: 11, length: 3.6, facing: 30, tilt: 0.12 }, // 結凍的小船：從湖心看的方位、離湖心多遠、船頭朝哪、斜在冰裡的角度（弧度）
    signpost: { x: -5, z: 3 },
    firePit: { x: -6, z: -4 },
  },

  // 港口 Holly Harbor（東南，只當裝飾；places.js 的 radius 讓它靠近海邊）：碼頭、船、燈塔、倉庫
  harbor: {
    clearings: [{ x: 0, z: -6, radius: 28 }],
    office: { x: -14, z: -6, facing: 90, width: 10, depth: 8, height: 4.6, roofHeight: 3 }, // 港務所（正面朝 +X）
    // 木棧道碼頭：從沙灘伸進海裡，走得上去（spec 4.4）
    piers: [
      { x: -5, from: -18, to: -62, width: 3.4 },
      { x: 9, from: -20, to: -52, width: 3 },
    ],
    deckHeight: 0.45, // 碼頭的高度（陸地是 0、海面是 -0.8）
    pierPostSpacing: 4,
    railHeight: 0.9, // 碼頭兩側繩子欄杆的高度（擋住人掉進海裡）
    bollardGap: 1.3, // 碼頭入口兩根短柱之間的空隙：人（碰撞直徑 0.9）走得過去、車和雪橇過不去
    boats: [
      { kind: 'fishing', x: -0.5, z: -48, facing: 180, length: 8 },
      { kind: 'sail', x: 13.5, z: -40, facing: 180, length: 7 },
      { kind: 'dinghy', x: -9.5, z: -42, facing: 166, length: 3.6 },
    ],
    bob: { height: 0.12, roll: 0.05, speed: 1.1 }, // 船隨波浪上下、左右晃
    lighthouse: { x: 26, z: -33, height: 12, radius: 1.6 },
    crates: { x: -8, z: 2 },
    signpost: { x: 4, z: 3 }, // 入口的路牌
    lamps: [
      { x: -2, z: -12 },
      { x: 12.5, z: -14 },
    ],
  },
}
