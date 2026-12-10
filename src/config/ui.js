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
  // 對象：world 給了 name 就用它（交通工具），不然用 targets 查 target 的中文名稱；查不到就只顯示動詞
  interact: {
    labels: {
      board: '上車',
      exit: '下車',
      // 階段 5（spec 16）
      pet: '摸摸',
      poke: '戳一戳',
      hangOrnaments: '掛吊飾',
      removeOrnaments: '取下吊飾',
      lightCandles: '點蠟燭',
      blowCandles: '吹熄蠟燭',
      serveDinner: '擺上聖誕大餐',
      clearDinner: '收拾聖誕大餐',
      writeLetter: '寫信給聖誕老人',
      postLetter: '投信',
      dress: '換上聖誕老人裝',
      takeSack: '領禮物袋',
      dropGift: '丟禮物進煙囪',
      chimney: '從煙囪進屋',
      placeGift: '放禮物',
      // 階段 7（spec 18）：對象是設施的 id，targets 不列，按鈕只顯示動詞
      rideWheel: '搭摩天輪',
      rideCoaster: '搭雲霄飛車',
      rideCarousel: '搭旋轉木馬',
    },
    targets: {
      dog: '小狗',
      cat: '小貓',
      tree: '聖誕樹',
      mantel: '壁爐檯',
      tableCandles: '餐桌',
      mailbox: '聖誕老人郵筒',
      homeChimney: '自己的家',
    },
  },
  // 畫面中間偏上的短訊息（world 寫入 stores.world.notice）：{done} 這類的地方換成 params 的值
  notices: {
    letterSent: '信寄出去了！小精靈會把信交給聖誕老人',
    dressed: '換上聖誕老人裝了！再找小精靈領禮物袋，就可以去送禮物',
    sackTaken: '領到禮物袋了！坐中央廣場的飛天雪橇，飛到發光的煙囪上面丟禮物',
    giftDelivered: '送到了！{done}／{total}',
    homeNext: '鄰居都送完了！最後一份：從自己家的煙囪進屋',
    homeArrived: '到家了！把禮物放在聖誕樹下',
    deliveryComplete: '全部送完了！聖誕快樂！',
  },
  noticeSeconds: 4, // 短訊息顯示幾秒
  // 寫信給聖誕老人（spec 16）：信的內容不存、不送出去
  letter: {
    maxLength: 400, // 最多幾個字
    placeholder: '親愛的聖誕老人：',
  },
  // 送禮物的面板（spec 16）：進度和下一步的提示
  delivery: {
    hints: {
      sleigh: '坐中央廣場的飛天雪橇，飛到發光的煙囪上面',
      flying: '飛到發光的煙囪上面丟禮物',
      home: '最後一份：飛到自己家上面，從煙囪進屋',
      tree: '把禮物放在家裡的聖誕樹下',
    },
  },
  volumeStep: 5, // 設定頁的音量滑桿一格是幾 %

  // 遊樂設施（階段 7、spec 18）：搭乘中畫面底部的名稱和「下來」按鈕；遊樂園地點卡片上的搭乘按鈕
  rides: {
    names: { 'ferris-wheel': '摩天輪', coaster: '雲霄飛車', carousel: '旋轉木馬' }, // world 寫入 stores.world.ride 的 id
    leave: '下來',
    lookHint: '拖曳看四周',
    // 地點卡片上的按鈕（按了直接傳送過去坐好）：地點 id → [{ ride: 設施 id, label }]
    cardButtons: {
      park: [
        { ride: 'ferris-wheel', label: '搭摩天輪' },
        { ride: 'coaster', label: '搭雲霄飛車' },
        { ride: 'carousel', label: '搭旋轉木馬' },
      ],
    },
  },

  // 鳥瞰（spec 17）：按鈕、歡迎卡片、地點卡片、操作提示
  birdsEye: {
    enter: '鳥瞰',
    leave: '回到人物',
    teleport: '傳送到這裡',
    welcomeTitle: '歡迎來到 Little Noel',
    welcome: {
      mouse: '拖曳旋轉、右鍵拖曳或 WASD 平移、滾輪縮放；點地名看介紹。',
      touch: '一指拖曳旋轉、兩指拖曳平移、捏合縮放；點地名看介紹。',
    },
    loading: '小鎮準備中…', // 一打開時載入全部區域，黑幕上的文字
    mapHint: '點地名看介紹', // 鳥瞰時的地圖：點地名是鏡頭飛過去（人物視角是傳送）
  },
  // 畫面上方的操作提示（一開始和換視角時顯示 hintSeconds 秒）
  hints: {
    person: {
      mouse: 'WASD／方向鍵移動・拖曳轉視角・滾輪縮放・V 切換視角・E 互動・B 鳥瞰',
      touch: '左下搖桿移動・右半邊拖曳轉視角、雙指縮放',
    },
    birdsEye: {
      mouse: '拖曳旋轉・右鍵拖曳／WASD 平移・滾輪縮放・B 回到人物',
      touch: '一指旋轉・兩指平移、捏合縮放',
    },
  },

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
