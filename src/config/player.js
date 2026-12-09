// 玩家角色的外觀：風格實驗室的圓頭小人（spec 8），可以換裝成聖誕老人
// 外觀之後會換成 Blender 模型，移動、碰撞、鏡頭都不依賴這裡的數值
export const playerConfig = {
  height: 1.5, // 整體身高（公尺），以冬裝毛帽的毛球頂端為準；換裝不會改變身體大小

  defaultOutfit: 'winter', // 第一次進來穿哪一套

  // 外觀選項（設定彈窗的「外觀」）：hat 是帽子樣式；聖誕老人另外有鬍子（beard）和腰帶（belt）
  outfits: {
    // 冬裝：藍外套、芥末黃毛帽、紅圍巾
    winter: {
      hat: 'beanie',
      colors: {
        coat: '#3f7fd9',
        hat: '#e8b23a',
        pompom: '#f4f7fc', // 帽子的毛球
        scarf: '#e23b3b',
        mittens: '#e23b3b', // 手套
        skin: '#d9a27c',
        legs: '#2d3142',
        eyes: '#1d1a26',
      },
    },
    // 聖誕老人（程式生成，之後換成 Blender 模型；階段 5 送禮也穿這套）：紅衣、白鬍子、紅帽
    santa: {
      hat: 'santa',
      beard: true,
      belt: true,
      colors: {
        coat: '#d8352b',
        hat: '#d8352b',
        pompom: '#f4f7fc',
        scarf: '#f4f7fc', // 白色毛領
        fur: '#f4f7fc', // 帽緣、衣襬的白毛
        beard: '#f4f7fc',
        nose: '#e8887a',
        belt: '#2b2036',
        buckle: '#f5b82e',
        mittens: '#f4f7fc',
        skin: '#e3b08c',
        legs: '#2b2036', // 黑靴
        eyes: '#1d1a26',
      },
    },
  },

  // 形狀（風格實驗室的比例，單位任意，最後會縮放到 height）
  shape: {
    segments: 16, // 圓弧的分段數
    legLength: 0.38,
    legRadius: 0.11,
    hipSpread: 0.14, // 兩腳左右距離的一半
    bodyHeight: 0.5, // 臀部到脖子（不含 neckGap）
    bodyRadius: 0.34,
    bodyLength: 0.3, // 身體膠囊中間直的部分（越短越圓）
    bodyLift: 0.03, // 身體離腿多高
    neckGap: 0.1, // 身體頂端到脖子
    headRadius: 0.42,
    headSink: 0.85, // 頭往下沉多少（頭半徑的倍數）
    hatScale: 1.06, // 毛帽比頭大一點
    hatLift: 0.12, // 毛帽往上多少（頭半徑的倍數）
    pompomRadius: 0.1,
    scarfRadius: 0.24,
    scarfTube: 0.09,
    eyeRadius: 0.055,
    eyeSpread: 0.14,
    eyeLift: 0.02,
    eyeDepth: 0.93, // 眼睛在頭表面的深度（頭半徑的倍數）
    armLength: 0.34,
    armRadius: 0.075,
    shoulderSpread: 0.34, // 肩膀左右距離的一半
    shoulderHeight: 0.84, // 肩膀高度
    armTilt: 0.25, // 手臂往外張開的角度（弧度）
    mittenRadius: 0.09,

    // 聖誕老人的零件（高度從頭的中心算起，負的是往下）
    santa: {
      brimLift: 0.42, // 帽緣在頭中心上方多高（頭半徑的倍數）
      brimRadius: 0.4,
      brimTube: 0.09,
      hatRadius: 0.4, // 尖帽底部半徑（和帽緣一樣大，頭頂才不會露出來）
      hatHeight: 0.62,
      hatTilt: 0.45, // 尖帽往後倒的角度（弧度）
      tipRadius: 0.1, // 帽尖的毛球
      beard: { x: 0.34, y: 0.28, z: 0.24, drop: 0.31, out: 0.22 }, // 鬍子（橢球的三個半徑、往下、往前）
      mustache: { radius: 0.075, spread: 0.075, drop: 0.1, out: 0.37, stretch: 1.4, flatten: 0.8 }, // 八字鬍（stretch：左右拉長；flatten：上下壓扁）
      nose: { radius: 0.055, drop: 0.04, out: 0.42 },
      belt: { height: 0.09, y: 0.2, proud: 0.01 }, // 腰帶（y：從臀部算起的高度；proud：比身體凸出多少）
      buckle: { width: 0.13, height: 0.11, depth: 0.04 },
      hem: { y: 0, radius: 0.31, tube: 0.06 }, // 衣襬的白毛（y：從臀部算起）
    },
  },

  // 動作
  motion: {
    strideLength: 0.9, // 每跨一步前進多少公尺（決定擺動快慢）
    walkSwing: 0.55, // 走路時手腳擺動角度（弧度）
    runSwing: 0.95, // 跑步時手腳擺動角度（弧度）
    bobHeight: 0.04, // 走路時身體上下彈跳（公尺）
    runLean: 0.15, // 跑步時身體前傾（弧度）
    idleBreath: 0.012, // 站著時身體微微起伏（公尺）
    idleBreathSpeed: 2, // 站著時起伏的速度（弧度/秒）
    settleRate: 10, // 停下時手腳回到原位的速度（每秒）
    // 騎交通工具（階段 4）：坐著時大腿往前抬、手往前伸（握方向盤、韁繩）；站在雪橇上時手往前握把手（弧度，往前為負）
    ride: { sitLegs: -1.45, sitArms: -0.9, standArms: -0.75 },
  },

  // 拿著東西（階段 5：信、禮物抱在胸前，禮物袋背在背上）：手往前抬的角度（弧度）；
  // 手上、背上東西的位置（形狀的單位：高度從臀部算，z 是往前多少）
  carry: { arms: 1.2, hands: { y: 0.32, z: 0.46 }, back: { y: 0.28, z: -0.3 } },
}
