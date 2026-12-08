// 會自動開關的門（spec 7：走進門就直接進屋）：一扇或兩扇門板，以門框邊緣為軸往屋內轉開
// 開關的程度由 entrances.js 控制；外觀包成獨立模組，之後可換成 Blender 模型
// 座標：原點在門口中間、門檻高度、外牆那一面；門板正面朝 +Z，關著時凸出外牆 depth 公尺
import * as THREE from 'three'
import { interiorConfig } from '../../config/interiors.js'
import { styleConfig } from '../../config/style.js'
import { createBuilder } from './kit.js'

const DEGREES_TO_RADIANS = Math.PI / 180
const KNOB = { radius: 0.055, segments: 8, inset: 0.14, height: 1.0, out: 0.04 } // 門把：離門板邊緣多遠、多高、凸出多少

/**
 * @param {object} options
 * @param {number} options.width 門口寬度
 * @param {number} options.height
 * @param {number} options.depth 門板厚度
 * @param {string} options.color
 * @param {number} [options.leaves] 1：門軸在左邊；2：從中間往兩邊開
 * @param {(builder: object, leaf: { width: number, height: number, depth: number }) => void} [options.decorate]
 *   在門板上加裝飾（花圈、玻璃）；座標原點在門板底部中間、門板內側那一面，正面朝 +Z
 */
export function createDoor({ width, height, depth, color, leaves = 1, decorate }) {
  const group = new THREE.Group()
  const hinges = []
  const builts = []
  const leafWidth = width / leaves
  for (let i = 0; i < leaves; i++) {
    const side = i === 0 ? -1 : 1 // 門軸在左邊（-1）或右邊（+1）
    const hinge = new THREE.Group()
    hinge.position.x = (side * width) / 2
    const builder = createBuilder()
    builder.begin({ x: (-side * leafWidth) / 2 }) // 門板中間
    builder.solid(new THREE.BoxGeometry(leafWidth, height, depth), color, { y: height / 2, z: depth / 2 })
    // 門把：在門軸的另一邊，裡外各一個
    const knobX = -side * (leafWidth / 2 - KNOB.inset)
    for (const z of [depth + KNOB.out, -KNOB.out]) {
      builder.solid(new THREE.SphereGeometry(KNOB.radius, KNOB.segments, KNOB.segments / 2), styleConfig.interiors.brass, {
        x: knobX,
        y: KNOB.height,
        z,
      })
    }
    decorate?.(builder, { width: leafWidth, height, depth })
    builder.end()
    const built = builder.build()
    hinge.add(built.object)
    group.add(hinge)
    hinges.push({ hinge, side })
    builts.push(built)
  }

  return {
    object: group,
    /** 開關的程度：0 = 關、1 = 全開（往屋內轉） */
    setOpen(amount) {
      const angle = amount * interiorConfig.door.openAngle * DEGREES_TO_RADIANS
      for (const { hinge, side } of hinges) hinge.rotation.y = -side * angle
    },
    dispose() {
      for (const built of builts) built.dispose()
    },
  }
}
