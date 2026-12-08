// 材質：所有程式生成的模型都從這裡建立，換風格時只要改 style.js（spec 3）
import * as THREE from 'three'
import { styleConfig } from '../config/style.js'

const created = new Set()

/** 建立一般表面材質；params 同 MeshStandardMaterial（color 可用 '#rrggbb'） */
export function createMaterial(params = {}) {
  const material = new THREE.MeshStandardMaterial({
    roughness: styleConfig.surface.roughness,
    metalness: styleConfig.surface.metalness,
    ...params,
  })
  created.add(material)
  return material
}

/** 不再使用的材質要釋放，免得佔記憶體 */
export function disposeMaterial(material) {
  created.delete(material)
  material.dispose()
}

/** style.js 改了質感時，更新所有已建立的材質 */
export function applySurfaceStyle() {
  for (const material of created) {
    material.roughness = styleConfig.surface.roughness
    material.metalness = styleConfig.surface.metalness
  }
}

/** 幫幾何加上單一顏色的頂點色（合併多個零件成一個網格時用） */
export function paintGeometry(geometry, color) {
  const c = new THREE.Color(color)
  const count = geometry.attributes.position.count
  const colors = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) colors.set([c.r, c.g, c.b], i * 3)
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geometry
}
