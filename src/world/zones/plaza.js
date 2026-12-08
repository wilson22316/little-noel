// 區域：中央聖誕樹廣場（spec 2.1）
import { createChristmasTree } from '../buildings/christmasTree.js'

export function createZone() {
  // 聖誕樹就在廣場正中央（世界原點），自己的座標就是世界座標
  return createChristmasTree()
}
