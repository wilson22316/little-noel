// 介面設定（Vue 元件用；改了重新整理頁面才會生效）
export const uiConfig = {
  // 手機虛擬搖桿（spec 4.2：左下）
  joystick: {
    size: 128, // 底座直徑（像素）
    knobSize: 56, // 搖桿頭直徑（像素）
    margin: 28, // 離螢幕左下角的距離（像素）
    touchPadding: 24, // 底座外圍多寬的範圍也能抓到搖桿（像素）
  },

  hintSeconds: 12, // 操作提示顯示幾秒後淡出
  volumeStep: 5, // 設定頁的音量滑桿一格是幾 %

  // 全島地圖（spec 6）：示意比例，市區放大、外圈縮小，地名才不會擠在一起
  // 地圖座標：島的半徑 = 100
  map: {
    ringScale: [0.34, 0.7, 0.9, 1], // 第 1、2、3 圈環狀路與海岸線畫在島半徑的多少（比例）
    seaMargin: 8, // 島外圍畫多寬的海
    roadWidth: 2.4, // 道路寬度
    markerRadius: 2.2, // 地點圓點的半徑
    // 地名放在圓點的哪一邊，避免互相重疊（below／above／left／right／upper-left／upper-right／lower-left／lower-right）
    // 沒列出的放在正下方；之後加了地點要重新看一次
    labelSide: {
      'gift-shop': 'upper-left',
      sweets: 'upper-right',
      cocoa: 'lower-right',
      bakery: 'left',
      'post-office': 'above', // 郵局在正北：地名往外放，才不會壓到內圈的店
      gingerbread: 'below', // 薑餅屋在正南：地名往外放，才不會壓到中央廣場的地名
    },
  },
}
