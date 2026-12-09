// 交通工具（roadmap 階段 4）：互動按鈕、地圖都讀這份資料；程式用 id 指交通工具
// kind：car／sled／sleigh（數值在 src/config/vehicles.js）；name 英文、nameZh 中文（介面的按鈕）
// home：停放處，place 是 places.js 的地點，x、z、facing 用那個地點的座標（同 src/config/outer.js 的區域座標；
//   facing 是度數，0 = 朝座標系的 +Z、90 = 朝 +X）
export const vehicles = [
  { id: 'red-car', kind: 'car', name: 'Little Red Car', nameZh: '復古小紅車', home: { place: 'tree-farm', x: -5, z: -19, facing: 0 } },
  { id: 'husky-sled', kind: 'sled', name: 'Husky Sled', nameZh: '哈士奇雪橇', home: { place: 'lake-cabin', x: 6, z: 4, facing: 90 } },
  // 廣場的座標系：原點在中央、+Z 朝北（places.js 的 angle 是 180）
  { id: 'flying-sleigh', kind: 'sleigh', name: 'Flying Sleigh', nameZh: '飛天馴鹿雪橇', home: { place: 'tree-plaza', x: 13, z: -12, facing: 90 } },
]

/** 用 id 找交通工具 */
export function getVehicle(id) {
  return vehicles.find((vehicle) => vehicle.id === id)
}
