// 世界裡的地點（spec 2.4）：招牌、地圖標籤、傳送清單都讀這份資料
// 程式一律用 id 指地點；改名只改 name（英文，招牌與地圖）、nameZh（中文，地圖小字）
// ring：center／inner／middle／outer（各圈的半徑在 src/config/world.js 的 ringRadius）
// angle：方位角（度，0 = 北、順時針）；phase：外觀出現在世界上的階段，室內何時做看 roadmap
// radius：離中心多遠（公尺，可省略；沒寫就用所在圈的半徑，例如港口要靠近海邊）
// signs：地點裡其他招牌的文字（英文）
// major：大地點（市中心、住宅區、外圈各區），鳥瞰縮得遠時只顯示這些地名（spec 17.3）
// intro：鳥瞰的地點介紹卡片上的一兩句中文介紹（spec 17.4）
// 方位與店名都是暫定，可以直接改
export const places = [
  { id: 'tree-plaza', name: 'Little Noel Square', nameZh: '聖誕樹廣場', ring: 'center', angle: 180, enterable: false, phase: 1, major: true, intro: '小鎮正中央的廣場，巨大的聖誕樹掛滿吊飾和燈串，樹頂有一顆金色星星。飛天馴鹿雪橇就停在廣場邊。' },
  { id: 'gift-shop', name: 'The Ribbon Box', nameZh: '禮物店', ring: 'inner', angle: 315, enterable: false, phase: 1, intro: '整棟像一個綁著緞帶和大蝴蝶結的禮物盒。' },
  { id: 'sweets', name: 'Candy Cane Corner', nameZh: '甜點店', ring: 'inner', angle: 45, enterable: false, phase: 1, intro: '粉紅色的甜點店，屋頂鋪著糖霜、插著大棒棒糖，門口有兩根拐杖糖。' },
  { id: 'cocoa', name: 'Cozy Cocoa', nameZh: '熱可可攤', ring: 'inner', angle: 135, enterable: false, phase: 1, intro: '屋頂擺著一大杯熱可可的小攤位，冷冷的晚上來一杯剛好。' },
  { id: 'home', name: 'Home Sweet Home', nameZh: '自己的家', ring: 'middle', angle: 290, enterable: true, phase: 1, intro: '你的家，住宅區裡金色大門的那一棟。屋裡有聖誕樹和火爐，小狗小貓在火爐旁邊睡覺。' },
  { id: 'residential', name: 'Brownstone Row', nameZh: '住宅區', ring: 'middle', angle: 250, enterable: false, phase: 1, major: true, intro: '紐約風格的紅磚排屋，門口有石階和鐵欄杆，大門掛著花圈。扮聖誕老人送禮時，要把禮物丟進這裡的煙囪。' },
  { id: 'bakery', name: 'Hundred Loaves Bakery', nameZh: '百種麵包店', ring: 'middle', angle: 76, enterable: true, phase: 1, intro: '擺滿各式麵包的麵包店，可以走進去逛，裡面有磚窯和長長的櫃台。' },
  { id: 'post-office', name: 'Elf Post Office', nameZh: '郵局', ring: 'middle', angle: 0, enterable: true, phase: 3, intro: '小精靈工作的寶藍色郵局。可以進去寫信給聖誕老人，也可以換上聖誕老人裝、領禮物袋去送禮。', signs: { santaMailbox: 'Letters to Santa' } },
  { id: 'gingerbread', name: 'The Great Gingerbread House', nameZh: '超巨大薑餅屋', ring: 'middle', angle: 180, enterable: true, phase: 3, intro: '用薑餅、糖霜和軟糖蓋成的超巨大薑餅屋，屋頂鋪著粉彩糖片，可以走進去。' },
  { id: 'ski', name: 'Snowcap Slopes', nameZh: '雪山滑雪場', ring: 'outer', angle: 0, enterable: false, phase: 4, major: true, intro: '島北邊的雪山，有雙人纜車和滑雪道，山腳有一間小木屋和雪人。', signs: { lodge: 'Ski Lodge' } },
  { id: 'park', name: 'Twinkle Park', nameZh: '遊樂園', ring: 'outer', angle: 45, enterable: false, phase: 4, major: true, intro: '有摩天輪、旋轉木馬和紅色雲霄飛車的遊樂園，入口是拐杖糖拱門，夜晚燈泡全部亮起來。三種設施都可以搭。', signs: { tickets: 'Tickets', popcorn: 'Popcorn', coaster: 'Reindeer Rush' } },
  { id: 'harbor', name: 'Holly Harbor', nameZh: '港口', ring: 'outer', angle: 135, radius: 262, enterable: false, phase: 4, major: true, intro: '海邊的港口，有紅白條紋的燈塔、伸到海上的碼頭和搖晃的船，碼頭走得上去。', signs: { office: 'Harbor Master' } },
  // 湖邊小屋能不能進入待確認（spec 7），先填 false
  { id: 'lake-cabin', name: 'Frosty Lake Cabin', nameZh: '湖邊小屋', ring: 'outer', angle: 225, enterable: false, phase: 4, major: true, intro: '結冰的湖邊有一間原木小屋，湖面走得上去，岸邊有火堆和長椅。' },
  { id: 'tree-farm', name: 'Evergreen Tree Farm', nameZh: '聖誕樹農場', ring: 'outer', angle: 315, enterable: false, phase: 4, major: true, intro: '紅色穀倉和排得整整齊齊的聖誕樹田，穀倉前靠著幾棵綁好網子的樹。', signs: { barn: 'Fresh Cut Trees' } },
]

/** 用 id 找地點 */
export function getPlace(id) {
  return places.find((place) => place.id === id)
}
