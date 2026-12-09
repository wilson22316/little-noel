// 船（階段 4）：港口的漁船、帆船、小艇，湖邊結凍在冰裡的划艇
// 外觀合併成一個上好色的幾何：原點在吃水線的中間、船頭朝 +Z；港口的船要各自上下晃，所以每艘是一個網格
import * as THREE from 'three'
import { styleConfig } from '../../config/style.js'
import { mergePainted } from './kit.js'

// 尺寸都是「佔船長的比例」，船長由呼叫的人決定
const HULL = { width: 0.34, height: 0.24, draft: 0.4, bow: 0.3 } // 船身：寬、高（吃水線上下合計）、吃水線以下佔多少、船頭尖的部分多長
const DECK = { inset: 0.04, thickness: 0.015 } // 甲板：比船身內縮、厚度
const KINDS = {
  fishing: { cabin: { width: 0.2, height: 0.2, depth: 0.22, z: -0.12 }, roof: 0.02, mast: { height: 0.55, z: 0.12 }, boom: { length: 0.3, at: 0.35 } }, // boom.at：吊桿在桅杆的哪個高度（比例）
  sail: { mast: { height: 1.05, z: 0.06 }, sail: { height: 0.9, foot: 0.48 } },
  dinghy: { seats: { zs: [-0.18, 0.12], depth: 0.06, thickness: 0.03 } }, // 划艇的座板
}
const MAST_RADIUS = 0.012
const SAIL_THICKNESS = 0.008
const SIDES = 8

/**
 * @param {'fishing' | 'sail' | 'dinghy'} kind
 * @param {number} length 船長（公尺）
 * @param {string} [hullColor] 船身的顏色（沒給就用 style.js 的 hulls）
 * @returns {THREE.BufferGeometry} 已上色的幾何（頂點色）
 */
export function createBoatGeometry(kind, length, hullColor) {
  const c = styleConfig.outer
  const k = KINDS[kind]
  const L = length
  const width = HULL.width * L
  const height = HULL.height * L
  const top = height * (1 - HULL.draft) // 船舷在吃水線上多高
  const parts = [
    { geometry: hullGeometry(width, height, L), color: hullColor ?? c.hulls[kind], at: { y: -height * HULL.draft } },
    { geometry: hullGeometry(width - DECK.inset * L * 2, DECK.thickness * L, L - DECK.inset * L * 2), color: c.boatDeck, at: { y: top } },
  ]
  if (k.cabin) {
    const cab = k.cabin
    parts.push({ geometry: new THREE.BoxGeometry(cab.width * L, cab.height * L, cab.depth * L), color: c.boatCabin, at: { y: top + (cab.height * L) / 2, z: cab.z * L } })
    parts.push({
      geometry: new THREE.BoxGeometry((cab.width + k.roof) * L, k.roof * L, (cab.depth + k.roof) * L),
      color: c.hulls[kind],
      at: { y: top + cab.height * L + (k.roof * L) / 2, z: cab.z * L },
    })
  }
  if (k.mast) {
    const mastHeight = k.mast.height * L
    parts.push({ geometry: new THREE.CylinderGeometry(MAST_RADIUS * L, MAST_RADIUS * L, mastHeight, SIDES), color: c.mast, at: { y: top + mastHeight / 2, z: k.mast.z * L } })
    if (k.boom) {
      const boom = k.boom.length * L
      parts.push({ geometry: new THREE.CylinderGeometry(MAST_RADIUS * L, MAST_RADIUS * L, boom, SIDES), color: c.mast, at: { y: top + mastHeight * k.boom.at, z: k.mast.z * L - boom / 2, rx: Math.PI / 2 } })
    }
  }
  if (k.sail) {
    // 三角帆：貼著桅杆往船尾張開
    const shape = new THREE.Shape()
    shape.moveTo(0, 0)
    shape.lineTo(-k.sail.foot * L, 0)
    shape.lineTo(0, k.sail.height * L)
    shape.closePath()
    const sail = new THREE.ExtrudeGeometry(shape, { depth: SAIL_THICKNESS * L, bevelEnabled: false })
    sail.rotateY(-Math.PI / 2) // 帆面轉到船的中線（YZ 平面），帆腳往船尾
    parts.push({ geometry: sail, color: c.sailCloth, at: { y: top + (k.mast.height - k.sail.height) * L, z: k.mast.z * L, x: (SAIL_THICKNESS * L) / 2 } })
  }
  for (const z of k.seats?.zs ?? []) {
    parts.push({ geometry: new THREE.BoxGeometry(width - DECK.inset * L, k.seats.thickness * L, k.seats.depth * L), color: c.boatDeck, at: { y: top, z: z * L } })
  }
  return mergePainted(parts)
}

// 船身：從上面看是船尾方、船頭尖的五邊形，往上擠出 height（原點在底部中間）
// 形狀畫在 XY 平面、船頭在 -Y：rotateX(-90°) 之後擠出方向朝上、船頭朝 +Z
function hullGeometry(width, height, length) {
  const shape = new THREE.Shape()
  const bowStart = -(length / 2 - HULL.bow * length)
  shape.moveTo(-width / 2, length / 2)
  shape.lineTo(width / 2, length / 2)
  shape.lineTo(width / 2, bowStart)
  shape.lineTo(0, -length / 2)
  shape.lineTo(-width / 2, bowStart)
  shape.closePath()
  const geometry = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false })
  geometry.rotateX(-Math.PI / 2)
  return geometry
}
