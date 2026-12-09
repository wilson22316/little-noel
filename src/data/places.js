// 世界裡的地點（spec 2.4）：招牌、地圖標籤、傳送清單都讀這份資料
// 程式一律用 id 指地點；改名只改 name（英文，招牌與地圖）、nameZh（中文，地圖小字）
// ring：center／inner／middle／outer（各圈的半徑在 src/config/world.js 的 ringRadius）
// angle：方位角（度，0 = 北、順時針）；phase：外觀出現在世界上的階段，室內何時做看 roadmap
// radius：離中心多遠（公尺，可省略；沒寫就用所在圈的半徑，例如港口要靠近海邊）
// signs：地點裡其他招牌的文字（英文）
// 方位與店名都是暫定，可以直接改
export const places = [
  { id: 'tree-plaza', name: 'Little Noel Square', nameZh: '聖誕樹廣場', ring: 'center', angle: 180, enterable: false, phase: 1 },
  { id: 'gift-shop', name: 'The Ribbon Box', nameZh: '禮物店', ring: 'inner', angle: 315, enterable: false, phase: 1 },
  { id: 'sweets', name: 'Candy Cane Corner', nameZh: '甜點店', ring: 'inner', angle: 45, enterable: false, phase: 1 },
  { id: 'cocoa', name: 'Cozy Cocoa', nameZh: '熱可可攤', ring: 'inner', angle: 135, enterable: false, phase: 1 },
  { id: 'home', name: 'Home Sweet Home', nameZh: '自己的家', ring: 'middle', angle: 290, enterable: true, phase: 1 },
  { id: 'residential', name: 'Brownstone Row', nameZh: '住宅區', ring: 'middle', angle: 250, enterable: false, phase: 1 },
  { id: 'bakery', name: 'Hundred Loaves Bakery', nameZh: '百種麵包店', ring: 'middle', angle: 76, enterable: true, phase: 1 },
  { id: 'post-office', name: 'Elf Post Office', nameZh: '郵局', ring: 'middle', angle: 0, enterable: true, phase: 3, signs: { santaMailbox: 'Letters to Santa' } },
  { id: 'gingerbread', name: 'The Great Gingerbread House', nameZh: '超巨大薑餅屋', ring: 'middle', angle: 180, enterable: true, phase: 3 },
  { id: 'ski', name: 'Snowcap Slopes', nameZh: '雪山滑雪場', ring: 'outer', angle: 0, enterable: false, phase: 4, signs: { lodge: 'Ski Lodge' } },
  { id: 'park', name: 'Twinkle Park', nameZh: '遊樂園', ring: 'outer', angle: 45, enterable: false, phase: 4, signs: { tickets: 'Tickets', popcorn: 'Popcorn' } },
  { id: 'harbor', name: 'Holly Harbor', nameZh: '港口', ring: 'outer', angle: 135, radius: 262, enterable: false, phase: 4, signs: { office: 'Harbor Master' } },
  // 湖邊小屋能不能進入待確認（spec 7），先填 false
  { id: 'lake-cabin', name: 'Frosty Lake Cabin', nameZh: '湖邊小屋', ring: 'outer', angle: 225, enterable: false, phase: 4 },
  { id: 'tree-farm', name: 'Evergreen Tree Farm', nameZh: '聖誕樹農場', ring: 'outer', angle: 315, enterable: false, phase: 4, signs: { barn: 'Fresh Cut Trees' } },
]

/** 用 id 找地點 */
export function getPlace(id) {
  return places.find((place) => place.id === id)
}
