// 繪製設定
export const renderConfig = {
  maxPixelRatio: 2, // 解析度倍率上限，避免高解析度手機畫太多像素而掉幀

  // 第一次進來的畫質：觸控裝置（手機、平板）／電腦
  defaultQuality: { touch: 'medium', desktop: 'high' },

  // 畫質選項（spec 14：影響解析度倍率、陰影、後製、雪量）
  // post：紙上風格後製；normals：墨線也看法線（多畫一次場景）；msaa：後製時的反鋸齒取樣數；snow：雪量比例
  quality: {
    low: { pixelRatio: 1, post: false, normals: false, msaa: 0, shadows: false, snow: 0.4 },
    medium: { pixelRatio: 1.5, post: true, normals: false, msaa: 0, shadows: false, snow: 0.7 },
    high: { pixelRatio: 2, post: true, normals: true, msaa: 4, shadows: true, snow: 1 },
  },

  // 陰影（只有高畫質）：跟著玩家的一塊範圍
  shadow: {
    mapSize: 2048,
    range: 45, // 玩家周圍幾公尺內有陰影
    depth: 250, // 陰影計算的深度範圍
    bias: -0.0004,
    normalBias: 0.03,
  },
}
