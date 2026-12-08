// 室內（spec 7）：走進門就直接進屋；靠近門口才載入（src/world/interiors/）
// 座標是建築自己的座標（公尺）：原點在建築底部中心、正面朝 +Z；家具的高度從室內地板算起
// 顏色在 style.js 的 interiors；室內燈光在 time.js
export const interiorConfig = {
  loadDistance: 35, // 玩家離門口多近就開始載入室內
  insideMargin: 0.1, // 進出門口的判定緩衝（公尺），站在門口時才不會一直切換
  wallThickness: 0.25, // 室內牆壁的厚度
  floorLift: 0.02, // 室內地板比建築底部高一點，避免和地面閃爍
  wallStripe: 0.3, // 壁紙條紋寬度
  plankWidth: 0.22, // 木地板每條的寬度
  plankLength: 1.6, // 木地板每條的長度
  tileSize: 0.6, // 格子地磚的大小
  bulbRadius: 0.06, // 室內燈串的燈泡大小
  twinkle: { speed: 2.2, min: 0.35 }, // 燈串閃爍：速度、最暗時的亮度
  fire: { tongues: 3, radius: 0.13, flicker: 0.22, speed: 9 }, // 爐火：幾道火焰、每道的半徑、晃動的幅度和速度
  // 線板：踢腳板、腰線、天花板線板的高度，凸出牆面多少，門框和窗框的寬度
  trim: { base: 0.14, rail: 0.06, crown: 0.16, proud: 0.04, casing: 0.12 },

  // 門：玩家靠近就往屋內打開（只有室內載入之後才會開）
  door: {
    openDistance: 2.4, // 離門多近會打開（公尺）
    openAngle: 100, // 打開幾度
    seconds: 0.4, // 開或關要幾秒
  },

  // 自己的家：brownstone 一樓（石階上去那層），天花板比外觀的樓層高一點，鏡頭才有空間
  home: {
    height: 4.4, // 天花板離地板多高
    wainscot: 1.1, // 下半部腰板的高度
    tree: { x: -2.1, z: -3.3, height: 3.3, radius: 1.2, bulbs: 70, turns: 6 }, // 左後角的聖誕樹
    // 右邊牆上的火爐（z 是火爐中心）
    fireplace: {
      z: -0.6,
      width: 2.0, // 壁爐整體寬度
      breastDepth: 0.35, // 煙囪牆凸出多少
      surroundHeight: 1.3, // 壁爐框的高度
      surroundDepth: 0.22, // 壁爐框比煙囪牆再凸出多少
      shelf: { height: 0.12, depth: 0.45, overhang: 0.15 }, // 壁爐上的檯子
      opening: { width: 1.0, height: 0.85 }, // 爐口
      hearth: { depth: 0.6, height: 0.06 }, // 爐前的石板
      flame: { width: 0.6, height: 0.55 }, // 火焰排開的寬度、高度
      glowRadius: 2.2, // 地上的暖光半徑
      haloSize: 2.6, // 夜晚爐口的光暈
    },
    rug: { x: 1.2, z: -0.6, width: 2.2, depth: 3.0, stripes: 5 }, // 火爐前的地毯
    sofa: { x: -0.4, z: -0.6, length: 2.3, depth: 0.9, seatHeight: 0.45, backHeight: 0.95, arm: 0.22 }, // 面向火爐
    table: { x: 1.7, z: 2.9, radius: 0.6, height: 0.75, chairGap: 0.95 }, // 窗邊的圓餐桌
    lamp: { x: 0.3, z: 0.4, drop: 1.0, radius: 0.26 }, // 天花板的吊燈（drop：從天花板垂下多長）
    stockings: 3, // 壁爐上掛幾隻襪子
    // 階段 5 的互動先把位置留好（spec 7）：火爐旁的小狗小貓、聖誕大餐、蠟燭
    reserved: {
      dog: { x: 2.4, z: 1.1 }, // 火爐左右兩側的寵物墊
      cat: { x: 2.5, z: -2.3 },
      mantelCandles: 3, // 壁爐檯子上的蠟燭（先不點）
      tableCandles: 2, // 餐桌上的蠟燭（先不點）；聖誕大餐放在餐桌上
    },
  },

  // 百種麵包店
  bakery: {
    height: 5,
    wainscot: 1.2,
    counter: { x: -1, z: -1.6, length: 9, depth: 0.9, height: 1.0, top: 0.08 }, // 櫃檯
    register: { x: 2.6, width: 0.55, height: 0.35, depth: 0.45 }, // 收銀機（x 是在櫃檯上的位置）
    // 後牆的麵包架：從 from 到 to，每層的高度
    shelves: { from: -7.3, to: 3.4, depth: 0.6, levels: [0.55, 1.15, 1.75, 2.35], top: 2.8, board: 0.05, post: 0.08, posts: 5 },
    displays: { width: 3.2, depth: 0.7, height: 0.85 }, // 前面兩扇櫥窗下的展示台
    loaves: { perShelf: 19, perDisplay: 8, onCounter: 8, rows: 2 }, // 4 層 × 19 ＋ 2 台 × 8 ＋ 8 = 100 個麵包
    // 右後角的磚窯：圓頂、爐口（mouth：寬、高）、煙囪、爐火
    oven: {
      x: 5.7,
      z: -4.3,
      radius: 1.35,
      base: 0.8, // 底座高度
      mouth: { width: 0.75, height: 0.55 },
      chimney: 0.32, // 煙囪半徑
      flame: { width: 0.4, height: 0.35 },
      glowRadius: 2.4,
      haloSize: 3,
    },
    tables: [
      { x: -5, z: 1.6 },
      { x: 5, z: 1.6 },
    ],
    table: { radius: 0.5, height: 0.75, chairGap: 0.8 },
    tree: { x: -7.05, z: 4.3, height: 2.4, radius: 0.6, bulbs: 40, turns: 5 }, // 左前角的小聖誕樹
    lightStrings: { count: 4, sag: 0.45, drop: 0.25 }, // 天花板的燈串（drop：離天花板多遠）
    lamps: { xs: [-4.5, -1, 2.5], drop: 1.4, radius: 0.22 }, // 櫃檯上方的吊燈
    chalkboard: { x: -2, y: 3.5, width: 4.6, height: 1.0 }, // 麵包架上方的黑板（寫店名）
  },
}
