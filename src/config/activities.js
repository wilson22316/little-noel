// 互動與遊戲化（roadmap 階段 5、spec 16）：自己家的小狗小貓、吊飾、蠟燭、聖誕大餐，郵局寄信，扮聖誕老人送禮
// 室內的位置是建築自己的座標（公尺；同 interiors.js：原點在建築底部中心、正面朝 +Z），高度從室內地板算
// 寵物的外觀在 characters.js，顏色在 style.js 的 activities，按鈕和提示文字在 ui.js

// 窗邊餐桌的步驟（stores/activities.js 存的 table）：空桌 → 擺上大餐 → 點蠟燭 → 吹熄（再按一次收拾，回到空桌）
export const TABLE_STEPS = { empty: 0, dinner: 1, lit: 2, blown: 3 }

export const activityConfig = {
  // 自己的家（位置大多從室內模組的 anchors 拿，這裡只放互動和動作的數值）
  home: {
    // 小狗小貓：待在火爐兩側的寵物墊上（位置在 interiors.js 的 home.reserved）
    pets: {
      interactRadius: 1.3, // 離墊子多近出現「摸摸」「戳一戳」
      colliderRadius: 0.35, // 墊子上的寵物擋住玩家的範圍
      turnSpeed: 5, // 轉身速度（弧度/秒）
      dog: {
        sleep: { min: 10, max: 16 }, // 趴著睡多久（秒）
        awake: { min: 5, max: 8 }, // 醒來坐著搖尾巴、看看四周多久
        lookAround: 0.6, // 坐著時左右看的角度（弧度）
        lookSpeed: 0.8,
        happy: { seconds: 3, hops: 3, hopHeight: 0.12 }, // 被摸：站起來面向玩家、搖尾巴、跳幾下
        afterHappy: 3, // 跳完坐著搖尾巴多久再趴下
      },
      cat: {
        sleep: { min: 12, max: 20 }, // 趴著睡多久
        look: { min: 3, max: 5 }, // 抬頭看看多久
        lookAround: 0.5, // 抬頭時左右看的角度（弧度）
        lookSpeed: 0.7,
        walkSpeed: 0.55, // 走去玩毛線球的速度（公尺/秒）
        reach: 0.28, // 停在離毛線球多遠的地方
        arrive: 0.02, // 離目的地多近算走到了
        play: { seconds: 7, swipeSpeed: 6, roll: 0.22, rolls: 3 }, // 玩毛線球：多久、撥的速度、球滾多遠、來回滾幾趟（整數，玩完剛好滾回原位）
      },
      yarn: { x: 1.15, z: -1.55, radius: 0.085 }, // 毛線球平常放的地方（地毯的角落）
    },
    // 聖誕樹的吊飾：一次掛一批，掛滿之後可以全部取下
    ornaments: {
      batches: 4, // 分幾批
      perBatch: 5, // 每批幾個
      radius: 0.075, // 吊飾球的半徑
      from: 0.2, // 從樹的多高掛到多高（佔樹高的比例）
      to: 0.84,
      out: 0.03, // 離樹葉的外輪廓多遠
      popSeconds: 0.45, // 一個吊飾彈出來要多久
      stagger: 0.1, // 同一批裡一個接一個的間隔
      interactRadius: 2.2, // 離樹的中心多近出現「掛吊飾」
    },
    // 蠟燭：壁爐檯上 3 根、餐桌上 2 根（位置是 interiors.js 留好的）
    candles: {
      flame: { radius: 0.024, height: 0.08 }, // 火焰的大小
      flicker: 0.18, // 火焰忽大忽小的幅度
      flickerSpeed: 11,
      lightSeconds: 0.3, // 一根點亮（或吹熄）要多久
      stagger: 0.22, // 一根接一根的間隔
      haloSize: 0.75, // 夜晚的光暈直徑
      mantelOut: 1.0, // 壁爐檯的互動點：從蠟燭往屋內多遠（玩家站在爐前的石板外面）
      mantelRadius: 1.3,
    },
    // 窗邊的圓餐桌：擺上大餐 → 點蠟燭 → 吹熄 → 收拾，按一次做下一步
    table: { interactRadius: 1.7 },
    dinner: { popSeconds: 0.55 }, // 大餐彈出來要多久
    pop: { overshoot: 1.7 }, // 彈出來的時候先變大一點再縮回來（back-out 的強度）
    hearthOut: 0.6, // 從煙囪進屋：站在爐前石板外面多遠，面向屋內
    gift: { size: 0.4, x: 0.95, z: 0.75 }, // 送禮的最後一份放在聖誕樹下（離樹的中心往屋內多遠）
  },

  // 郵局：左牆的寫信桌和 "Letters to Santa" 郵筒、包禮物的小精靈
  postOffice: {
    desk: { out: 0.95, radius: 1.2 }, // 寫信桌的互動點：從桌子中間往屋內多遠、半徑
    mailbox: { out: 0.85, radius: 1.2, flySeconds: 0.55, sinkSeconds: 0.25, hold: 1.05 }, // 投信：信飛進投信口要多久、縮進去要多久；hold：信從多高飛出去（手的高度）
    elf: { out: 1.05, radius: 1.3 }, // 包禮物的小精靈：互動點在矮桌前面多遠
    cheer: { seconds: 1.8, hop: 0.16, hopSpeed: 9, arms: 2.6 }, // 小精靈歡呼：多久、跳多高、多快、手舉多高（弧度）
  },

  // 扮聖誕老人送禮：郵局領禮物袋 → 坐飛天雪橇飛到發光的煙囪上方丟禮物 → 最後從自己家的煙囪進屋，把禮物放在聖誕樹下
  delivery: {
    houses: 5, // 送幾戶鄰居（再加上自己的家）；從住宅區平均挑
    skyRadius: 9, // 雪橇離煙囪多近（只看水平距離）出現「丟禮物」
    chimneyRadius: 9, // 雪橇離自己家的煙囪多近出現「從煙囪進屋」
    skyKeep: 30, // 出現之後，飛過頭多遠以內還能按（雪橇放開油門還會滑一大段；全速飛過約有 2 秒可以按）
    dropSeconds: 1.1, // 禮物從雪橇掉到煙囪口要多久
    sinkSeconds: 0.25, // 禮物縮進煙囪要多久
    dropSpin: 5, // 掉下來時轉多快（弧度/秒）
    giftSize: 0.5, // 丟下去的禮物大小
    // 煙囪上方的光柱和轉圈的禮物：從遠處就看得到要送哪一戶
    beacon: { height: 22, radius: 0.8, opacity: 0.32, pulse: 0.25, pulseSpeed: 2.5, giftLift: 2.6, giftSize: 1.1, spin: 1.2, bob: 0.3, bobSpeed: 2 },
  },

  // 玩家拿著的東西（掛在玩家外觀的 anchors 上；位置在 player.js 的 carry）
  carry: {
    sack: { scale: 0.32, tilt: 0.25, drop: 0.3, back: 0.2 }, // 背上的禮物袋（傳送動畫的袋子縮小；tilt：往後倒；drop：袋底在背的下面多少；back：往後多少）
    giftSize: 0.32, // 手上的禮物
  },

  soundQueue: 8, // 同一時間最多排幾個音效（聲音還沒開始時不會一直累積）
}
