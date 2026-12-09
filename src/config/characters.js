// 程式生成的角色（roadmap 階段 3）：雪橇上的聖誕老人、郵局裡工作的小精靈、路上散步的路人；階段 5 加了自己家的小狗小貓
// 外觀都是和玩家一樣的圓頭小人（spec 8）；之後可以整個換成 Blender 模型，走路和動作的邏輯不依賴這裡的外觀數值
export const characterConfig = {
  // 坐在雪橇上的聖誕老人（公尺；原點在座位上、面向 +Z）
  santa: {
    belly: { radius: 0.42, y: 0.45, squash: 0.9 }, // 圓滾滾的肚子（squash：上下壓扁一點）
    hem: { radius: 0.38, tube: 0.08, y: 0.14 }, // 衣襬的白毛
    belt: { radius: 0.4, height: 0.1, y: 0.4 },
    buckle: { width: 0.14, height: 0.12, depth: 0.04 },
    head: { radius: 0.26, y: 1.02 },
    beard: { x: 0.24, y: 0.22, z: 0.16, drop: 0.16, out: 0.14 }, // 鬍子（橢球的三個半徑、往下、往前）
    mustache: { radius: 0.06, spread: 0.07, drop: 0.05, out: 0.24 },
    nose: { radius: 0.045, out: 0.26 },
    eyes: { radius: 0.03, spread: 0.09, lift: 0.06, out: 0.235 },
    hat: { radius: 0.25, height: 0.45, tilt: 0.5, brim: 0.07, lift: 0.14, pompom: 0.08 }, // 往後倒的尖帽
    arm: { length: 0.42, radius: 0.09, mitten: 0.1, shoulder: { x: 0.36, y: 0.72 } },
    reins: { reach: 0.95, drop: 0.35 }, // 左手拉韁繩：手往前伸多遠、往下多少
    wave: { angle: 0.5, speed: 6, tilt: 0.35 }, // 右手舉起來揮：左右擺的角度、速度，往外倒的角度（弧度）
    leg: { radius: 0.12, length: 0.5, boot: 0.13 },
    segments: 14,
    colors: {
      coat: '#d8352b',
      fur: '#f4f7fc',
      beard: '#f4f7fc',
      skin: '#e3b08c',
      nose: '#e8887a',
      belt: '#2b2036',
      buckle: '#f5b82e',
      boots: '#2b2036',
      eyes: '#1d1a26',
    },
  },

  // 郵局的小精靈：比玩家矮，尖耳朵、尖帽子（帽尖有鈴鐺）、條紋襪子（形狀的單位任意，最後縮放到 height）
  elf: {
    height: 1.05, // 帽尖的高度（公尺）
    shape: {
      segments: 12,
      legLength: 0.3,
      legRadius: 0.06,
      hipSpread: 0.08,
      shoe: { length: 0.2, radius: 0.055 },
      bodyHeight: 0.36,
      bodyRadius: 0.17,
      bodyLength: 0.1, // 身體膠囊中間直的部分
      collar: { radius: 0.17, height: 0.08 }, // 鋸齒領子（圓錐）
      belt: { height: 0.05, y: 0.12, buckle: 0.07 },
      headRadius: 0.2,
      headLift: 0.17, // 頭的中心在身體頂端上方多高
      ear: { radius: 0.045, length: 0.15, tilt: 0.6 }, // 尖耳朵往上翹的角度（弧度）
      nose: 0.035,
      eye: { radius: 0.025, spread: 0.07, lift: 0.03 },
      hat: { radius: 0.19, height: 0.42, tilt: 0.4, brim: 0.035, bell: 0.045 },
      armLength: 0.24,
      armRadius: 0.05,
      hand: 0.055,
      shoulderSpread: 0.18,
      shoulderHeight: 0.6, // 肩膀離地多高
      armTilt: 0.3,
      stripe: 0.05, // 襪子條紋的寬度
    },
    colors: {
      suits: ['#2a8a52', '#3c9a5f'], // 衣服（輪流）
      hats: ['#d8352b', '#2a8a52', '#d8352b'],
      collar: '#d8352b',
      trim: '#f4f7fc', // 帽緣
      bell: '#f5b82e',
      belt: '#2b2036',
      buckle: '#f5b82e',
      skin: '#f0c8a0',
      cheeks: '#e8887a', // 鼻子
      eyes: '#1d1a26',
      stockings: ['#d8352b', '#f4f7fc'],
      shoes: '#2f6b45',
      parcel: '#b5793f', // 搬的包裹
      string: '#f4f7fc',
    },
    // 動作：蓋郵戳的手上下、分信的手輪流往上伸、搬包裹走路、包禮物的手前後動
    motion: {
      stampSpeed: 5, // 蓋郵戳（弧度/秒）
      stampRaise: 1.4, // 手舉多高（弧度）
      sortSpeed: 2.4,
      sortRaise: 2.6,
      wrapSpeed: 3,
      wrapRaise: 1.2,
      wrapWiggle: 0.3, // 包禮物的手前後動多少（弧度）
      walkSpeed: 0.9, // 搬包裹走路的速度（公尺/秒）
      strideLength: 0.4,
      swing: 0.6,
      bob: 0.025, // 走路時上下彈（公尺）
      carryRaise: 1.2, // 抱著包裹的手往前舉多高
      pause: 1.2, // 走到一端停多久（秒）
      turnSpeed: 5, // 轉身速度（弧度/秒）
    },
  },

  // 自己家火爐旁的小狗小貓（階段 5）：程式生成的四腳動物（公尺；原點在腳底中間、面向 +Z），之後可以換成 Blender 模型
  // 身體的零件從身體中心算，頭的零件從頭的中心算；body.length 是整隻身體（膠囊）的長度；leg.top：腿的支點在身體中心下面多少
  // 姿勢 poses：bodyY 身體中心離地多高、pitch 身體前後傾（負的是前面抬高）、front／rear 前後腳往前擺的角度（負的是往前）、
  // head 頭往下低的角度、tail 尾巴往上翹的角度（弧度）；睡覺、被摸、玩毛線球的行為在 activities.js
  dog: {
    segments: 12,
    body: { radius: 0.15, length: 0.5, chest: 0.12 }, // chest：胸口淺色那塊的半徑
    leg: { radius: 0.05, length: 0.24, top: -0.06, front: 0.17, rear: -0.16, spread: 0.085 },
    neck: { y: 0.1, z: 0.24 }, // 頭的支點（從身體中心算）
    head: { radius: 0.13, y: 0.08, z: 0.06 }, // 頭的中心（從支點算）
    snout: { radius: 0.06, length: 0.13, y: -0.035, z: 0.1 }, // 嘴巴（橢球）
    nose: 0.027,
    eyes: { radius: 0.022, spread: 0.055, y: 0.035, z: 0.112 },
    ears: { type: 'floppy', width: 0.05, length: 0.1, depth: 0.025, x: 0.11, y: 0.01, z: -0.01, tilt: 0.35 }, // 垂下來的耳朵
    tail: { radius: 0.035, length: 0.2, y: 0.07, z: -0.24 },
    collar: { radius: 0.095, tube: 0.022, tag: 0.025 }, // 紅項圈和金色名牌
    colors: { fur: '#c98d55', light: '#f2e4c6', ears: '#8a5a3c', nose: '#2b2036', eyes: '#1d1a26', collar: '#d8352b', tag: '#f5b82e' },
    poses: {
      stand: { bodyY: 0.3, pitch: 0, front: 0, rear: 0, head: 0, tail: 0.8 },
      sit: { bodyY: 0.22, pitch: -0.55, front: 0.55, rear: -1.0, head: 0.45, tail: -0.25 },
      lie: { bodyY: 0.14, pitch: 0, front: -1.45, rear: 1.45, head: 0.2, tail: -0.1 },
    },
    motion: {
      stride: 0.22, // 走一步多遠（決定腳擺動的快慢）
      swing: 0.55, // 走路時腳擺動的角度
      wag: { speed: 14, angle: 0.7 }, // 搖尾巴
      sway: { speed: 1.2, angle: 0.1 }, // 尾巴平常慢慢擺
      breath: { speed: 2.4, sleep: 1.2, amount: 0.035 }, // 呼吸：醒著、睡著的速度，身體起伏的比例
      sleepHead: 0.3, // 睡覺時頭再低多少
      blend: 5, // 換姿勢的速度（每秒）
      paw: 1.3, // 前腳往前撥的角度
      eyeClosed: 0.15, // 閉眼時眼睛剩多高（比例）
    },
  },
  cat: {
    segments: 12,
    body: { radius: 0.095, length: 0.42, chest: 0.075 },
    leg: { radius: 0.032, length: 0.17, top: -0.04, front: 0.12, rear: -0.12, spread: 0.05 },
    neck: { y: 0.07, z: 0.17 },
    head: { radius: 0.095, y: 0.06, z: 0.04 },
    snout: { radius: 0.035, length: 0.05, y: -0.03, z: 0.075 },
    nose: 0.014,
    eyes: { radius: 0.016, spread: 0.04, y: 0.02, z: 0.083 },
    ears: { type: 'pointy', radius: 0.035, length: 0.075, x: 0.055, y: 0.07, z: -0.005, tilt: 0.35 }, // 尖耳朵
    tail: { radius: 0.022, length: 0.34, y: 0.04, z: -0.19 },
    colors: { fur: '#e8944a', light: '#fbf1e2', ears: '#f0a898', nose: '#e8887a', eyes: '#2a3324' },
    poses: {
      stand: { bodyY: 0.21, pitch: 0, front: 0, rear: 0, head: 0, tail: 1.0 },
      sit: { bodyY: 0.13, pitch: -0.6, front: 0.6, rear: -1.05, head: 0.55, tail: -0.2 },
      lie: { bodyY: 0.085, pitch: 0, front: -1.5, rear: 1.5, head: 0.08, tail: -0.12 },
    },
    motion: {
      stride: 0.16,
      swing: 0.6,
      wag: { speed: 9, angle: 0.5 },
      sway: { speed: 1.1, angle: 0.3 },
      breath: { speed: 2.2, sleep: 1.1, amount: 0.04 },
      sleepHead: 0.3,
      blend: 6,
      paw: 1.4,
      eyeClosed: 0.15,
    },
  },

  // 路人：沿著第 1、2 圈環狀路散步，在店門口停一下（數量依畫質，手機預設是中畫質）
  townsfolk: {
    count: { low: 4, medium: 8, high: 12 },
    height: { min: 1.3, max: 1.62 }, // 身高範圍（玩家 1.5）
    // world.js ringRoads 的第幾圈、分到幾成的人、經過哪些店門口會停下來看（還沒蓋好的店會跳過）
    rings: [
      { road: 0, share: 0.35, shops: ['gift-shop', 'sweets', 'cocoa'] },
      { road: 1, share: 0.65, shops: ['bakery', 'post-office', 'gingerbread'] },
    ],
    laneInset: 1.1, // 走在離路邊多遠的地方（順時針走外側、逆時針走內側）
    laneChange: 0.7, // 掉頭後斜斜走到另一邊車道時，往旁邊移動的速度（公尺/秒，要比 speed.min 慢）
    speed: { min: 1.0, max: 1.45 }, // 走路速度（公尺/秒），每個人不一樣
    stop: { chance: 0.55, seconds: { min: 2, max: 5 } }, // 經過店門口時停下來的機率、停多久
    turnSpeed: 4, // 轉身速度（弧度/秒）
    turnBeforeWalk: 35, // 面向和要走的方向差幾度以內才邁步（差更多就先原地轉身）
    personalSpace: 1.7, // 玩家擋在前面多近就停下來等（公尺）
    blockAngle: 60, // 玩家在正前方左右幾度以內才算擋路
    giveUp: 3, // 被擋住多久就掉頭（秒）
    followGap: 1.5, // 同一條路上跟前面的人保持多遠
    colliderRadius: 0.35, // 玩家撞到路人的範圍
    motion: { strideLength: 0.75, swing: 0.5, bob: 0.03, settleRate: 8, armSwing: 0.8 }, // armSwing：手擺動是腳的幾倍
    // 外觀：每個人從清單裡隨機挑（固定種子，每次一樣）
    palettes: {
      coats: ['#d8352b', '#2f7d50', '#e8b23a', '#8a5a44', '#6a4c93', '#3d6fb8', '#cc4134', '#4c9c66'],
      hats: ['#f4f7fc', '#e8b23a', '#d8352b', '#2f7d50', '#3d6fb8', '#ff80dc'],
      accents: ['#e23b3b', '#f4f7fc', '#e8b23a', '#4c9c66', '#55a3ff'], // 圍巾、毛球、手套
      legs: ['#2d3142', '#4a3b30', '#3b4a6b'],
      skins: ['#d9a27c', '#f0c8a0', '#a86f4c', '#7a4e34', '#e3b08c'],
    },
    colors: { eyes: '#2a2228' }, // 眼睛（會再乘上膚色，所以不是全黑）
  },
}
