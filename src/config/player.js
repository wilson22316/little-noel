// 玩家角色的外觀：風格實驗室的圓頭小人（spec 8）
// 外觀之後會換成 Blender 模型，移動、碰撞、鏡頭都不依賴這裡的數值
export const playerConfig = {
  height: 1.5, // 整體身高（公尺），下面的形狀會等比例縮放到這個高度

  colors: {
    coat: '#3f7fd9', // 藍外套
    hat: '#e8b23a', // 芥末黃毛帽
    pompom: '#f4f7fc', // 毛帽的毛球
    scarf: '#e23b3b', // 紅圍巾
    mittens: '#e23b3b', // 手套
    skin: '#d9a27c',
    legs: '#2d3142',
    eyes: '#1d1a26',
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
  },
}
