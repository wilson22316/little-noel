// 交通工具（roadmap 階段 4、spec 4.5）：復古小紅車、哈士奇雪橇、飛天馴鹿雪橇；單位公尺、秒、弧度
// 停放的位置、名稱在 src/data/vehicles.js；外觀（world/vehicles/，之後換 Blender 模型）的大小和顏色在各自的 model，細部比例在外觀模組裡
// 碰撞圓（colliders）沿著車身排：z 是離中心多遠（往前為正）、r 是半徑；停著的時候也用這幾個圓擋住玩家
export const vehicleConfig = {
  interactRadius: 3.6, // 玩家離交通工具中心多近會出現「上車」
  modelLoadDistance: 170, // 離交通工具多近才載入外觀（和區域一樣）
  exitDistance: 2.1, // 下車時站在交通工具左邊（被擋住就換右邊、後面、前面）多遠
  steerRate: 6, // 方向盤跟上按鍵／搖桿的速度（每秒）
  collisionSlowdown: 0.7, // 撞到東西時減速多少（0 = 不減速、1 = 正面撞上立刻停下）
  collisionIterations: 3, // 每一小步推開碰撞物幾次（幾個圓互相影響，要多推幾次才穩）

  // 復古小紅車：停在聖誕樹農場
  car: {
    maxSpeed: 13, // 最快（公尺/秒）
    reverseSpeed: 4, // 倒車最快
    acceleration: 6, // 加速（公尺/秒²）
    braking: 14, // 踩煞車（往反方向推）
    drag: 4, // 放開油門時慢慢停下
    steer: 1.7, // 方向盤打到底時每秒轉幾弧度
    steerSpeed: 4, // 速度到這裡（公尺/秒）轉向才有完整效果：停著的時候不能原地轉
    colliders: [
      { z: 1.05, r: 0.95 },
      { z: -1.05, r: 0.95 },
    ],
    tilt: { sample: 1.3, rate: 8 }, // 依地形前後左右傾斜：取樣離中心多遠、跟上的速度
    camera: { extraDistance: 3.5, targetHeight: 1.5 }, // 駕駛時鏡頭再拉遠多少、看向多高
    model: {
      length: 3.6,
      width: 1.6,
      wheelRadius: 0.36,
      maxWheelTurn: 0.45, // 前輪最多轉幾弧度（方向盤打到底）
      colors: {
        body: '#d8352b',
        trim: '#f4f1e8', // 輪框、保險桿
        tire: '#2b2036',
        seat: '#7a4a32',
        glass: '#cfe3f2',
        frame: '#2b2036', // 擋風玻璃框、方向盤
        wreath: '#2a7a45', // 水箱罩上的花圈
        bow: '#f5b82e',
      },
    },
  },

  // 哈士奇雪橇：停在湖邊小屋；玩家站在雪橇後面的滑板上
  sled: {
    maxSpeed: 10,
    reverseSpeed: 2.5,
    acceleration: 5,
    braking: 10,
    drag: 3,
    steer: 1.5,
    steerSpeed: 3,
    colliders: [
      { z: 4.1, r: 0.7 }, // 前面一對狗
      { z: 2.4, r: 0.7 }, // 後面一對狗
      { z: 0.5, r: 0.65 }, // 雪橇
      { z: -0.7, r: 0.65 }, // 雪橇後半和站在後面的人
    ],
    tilt: { sample: 1.2, rate: 8 },
    camera: { extraDistance: 3.5, targetHeight: 1.6 },
    model: {
      length: 2.2,
      width: 0.95,
      dogs: { pairs: 2, spacing: 1.7, ahead: 0.8, gap: 0.9, length: 0.95, bob: 0.08, bobSpeed: 13 }, // 狗：幾對、前後間距、第一對離雪橇多遠、左右間距、身長、跑步時上下的幅度與快慢
      colors: {
        wood: '#a06a3a',
        runner: '#5e3b2a',
        basket: '#d8352b', // 雪橇上的布
        rope: '#e2d2b0',
        harness: '#d8352b',
        white: '#f4f7fc', // 狗的臉、肚子、腳
        fur: ['#6f7a8a', '#3d4250', '#9a6a45', '#8d96a6'], // 每隻狗背上的毛色
        eye: '#2b2036',
      },
    },
  },

  // 飛天馴鹿雪橇：停在聖誕樹廣場；上車就起飛到固定高度，下車時降落到下方的空地
  sleigh: {
    altitude: 50, // 飛行高度（從海面算；要比雪山、摩天輪高）
    climbRate: 8, // 起飛每秒升高多少
    descentRate: 7, // 降落每秒降低多少
    maxSpeed: 22,
    acceleration: 8,
    drag: 4,
    steer: 1.3, // 空中轉向（停在空中也能轉）
    bank: 0.35, // 轉彎時往內側傾斜（弧度）
    pitchPerClimb: 0.04, // 爬升時抬頭（每公尺/秒幾弧度）
    tiltRate: 4, // 傾斜跟上的速度
    colliders: [
      { z: 0, r: 1.2 }, // 雪橇
      { z: 3.6, r: 1.1 }, // 馴鹿
    ],
    landing: {
      search: 45, // 從正下方往外找空地，最遠找多遠
      step: 3, // 每一圈往外多少、圈上每隔多少試一次
      maxStep: 1.2, // 腳下各點的高低差超過這個就不降落（斜坡、台階）
      clearance: 1.5, // 碰撞圓外面再留多寬才算空地（降落時才不會擦到樹冠、屋簷）
      speed: 12, // 飛到空地上方的速度
      arrive: 0.5, // 離空地上方多近就開始往下降
    },
    camera: { extraDistance: 8, targetHeight: 1.8 },
  },
}
