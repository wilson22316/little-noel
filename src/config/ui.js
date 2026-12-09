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

  // 互動按鈕（spec 4.6）：kind → 按鈕上的動詞；按鈕文字是「動詞：對象」（例如「上車：復古小紅車」）
  // 階段 5 加了新的互動（戳小貓、掛吊飾、寄信）就在這裡加 kind
  interact: {
    labels: { board: '上車', exit: '下車' },
  },
  volumeStep: 5, // 設定頁的音量滑桿一格是幾 %

  // 全島地圖（spec 6）：示意比例，市區放大、外圈縮小，地名才不會擠在一起
  // 地圖座標：島的半徑 = 100
  map: {
    ringScale: [0.34, 0.7, 0.9, 1], // 第 1、2、3 圈環狀路與海岸線畫在島半徑的多少（比例）
    seaMargin: 8, // 島外圍畫多寬的海
    roadWidth: 2.4, // 道路寬度
    spurWidth: 1.8, // 外圈支路的寬度
    markerRadius: 2.2, // 地點圓點的半徑
    // 地名放在圓點的哪一邊，避免互相重疊（below／above／left／right／upper-left／upper-right／lower-left／lower-right）
    // 沒列出的放在正下方；之後加了地點要重新看一次，手機尺寸最擠（地圖最小、字已經是最小的 10px）
    // 階段 4 在 375×812 和 1280×720 檢查過都不重疊、不超出彈窗（spec 6）
    labelSide: {
      'gift-shop': 'upper-left',
      sweets: 'right', // 階段 4 從右上改成右邊：讓出位置給遊樂園的地名
      cocoa: 'right', // 階段 4 從右下改成右邊：讓出位置給港口的地名
      bakery: 'lower-left', // 階段 4 從左邊改成左下：甜點店的地名改到右邊後，左邊會碰到
      'post-office': 'below', // 郵局在正北：階段 4 改成往內放，外面讓給正北外圈的滑雪場
      gingerbread: 'below', // 薑餅屋在正南：地名往外放，才不會壓到中央廣場的地名
      // 外圈（階段 4）：圓點靠近地圖邊緣
      ski: 'right', // 正北：放右邊（往外會超出地圖）
      park: 'below',
      harbor: 'above',
      'lake-cabin': 'above',
      'tree-farm': 'above', // 往外放：往內會壓到禮物店
    },
  },
}
