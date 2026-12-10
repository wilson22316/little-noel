// 夜晚會亮的東西（spec 9：夜晚窗戶、路燈、聖誕樹燈串亮起）
// 白天、夜晚的顏色與亮度在 time.js（再套上風格的覆寫，stylePreset.js）；日夜漸變時 setNightAmount() 一次更新全部
import * as THREE from 'three'
import { styleConfig } from '../config/style.js'
import { EFFECTS_LAYER, SELF_LIT } from './postprocess/paperPost.js'
import { timeValue } from './stylePreset.js'

const HALO_TEXTURE_SIZE = 64 // 光暈貼圖的像素大小
const HALO_CORE = 0.15 // 光暈中心最亮的範圍（佔半徑的比例）
const HALO_CORE_ALPHA = 0.6 // 光暈中心範圍外緣的不透明度
const HIDDEN_OPACITY = 0.01 // 光暈淡到這個程度就不畫
const GROUND_GLOW_SEGMENTS = 64
const GROUND_GLOW_OFFSET = -4 // 地面光暈畫的時候往鏡頭拉近一點，避免和地面閃爍

// 種類 → 跟著日夜變的是顏色（time.js 的哪個顏色）還是亮度（哪個數值）
const KINDS = {
  window: { color: 'windowColor' }, // 窗戶（從外面看）
  pane: { color: 'paneColor' }, // 從室內看出去的窗戶
  lamp: { color: 'lampColor' }, // 路燈、壁燈
  bulb: { brightness: 'bulbBrightness' }, // 燈串（燈泡各自的顏色用 instanceColor）
  sign: { brightness: 'signBrightness' }, // 招牌
}

const materials = new Map() // 材質 → 種類
const glows = new Map() // 光暈的材質 → 不透明度用 time.js 的哪個數值
let amount = 0 // 0 = 白天、1 = 夜晚
let haloTexture = null
const dayColor = new THREE.Color()
const nightColor = new THREE.Color()

/** time.js 裡白天與夜晚的某個數值，依目前的夜晚程度混合 */
export function nightValue(key) {
  const day = timeValue('day', key)
  return day + (timeValue('night', key) - day) * amount
}

function refresh(material, kind) {
  if (kind.color) {
    material.color.copy(dayColor.set(timeValue('day', kind.color))).lerp(nightColor.set(timeValue('night', kind.color)), amount)
  } else {
    material.color.setScalar(nightValue(kind.brightness))
  }
}

function refreshGlow(material, key) {
  material.color.set(styleConfig.town.haloColor)
  material.opacity = nightValue(key)
  material.visible = material.opacity > HIDDEN_OPACITY
}

/** 日夜漸變時呼叫（timeOfDay 的 onChange）：0 = 白天、1 = 夜晚 */
export function setNightAmount(value) {
  amount = value
  for (const [material, kind] of materials) refresh(material, kind)
  for (const [material, key] of glows) refreshGlow(material, key)
}

/** 會跟著日夜變亮變暗的材質；kind：window／pane／lamp／bulb／sign */
export function createNightMaterial(kind, params = {}) {
  const material = new THREE.MeshBasicMaterial({ ...SELF_LIT, ...params })
  materials.set(material, KINDS[kind])
  refresh(material, KINDS[kind])
  return material
}

/** 一組光暈（夜晚才看得到）：positions 是 [x, y, z, x, y, z, …]，size 是光暈直徑（公尺） */
export function createHalos(positions, size) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  const material = new THREE.PointsMaterial({
    size,
    map: getHaloTexture(),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  })
  glows.set(material, 'haloOpacity')
  refreshGlow(material, 'haloOpacity')
  const points = new THREE.Points(geometry, material)
  points.layers.set(EFFECTS_LAYER) // 後製的墨線不描光暈
  return points
}

/** 地面上的一圈暖光（夜晚才看得到，例如聖誕樹照亮廣場）：radius 是半徑，亮度用 time.js 的 key */
export function createGroundGlow(radius, key) {
  const geometry = new THREE.CircleGeometry(radius, GROUND_GLOW_SEGMENTS).rotateX(-Math.PI / 2)
  const material = new THREE.MeshBasicMaterial({
    map: getHaloTexture(),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    polygonOffset: true,
    polygonOffsetFactor: GROUND_GLOW_OFFSET,
    polygonOffsetUnits: GROUND_GLOW_OFFSET,
  })
  glows.set(material, key)
  refreshGlow(material, key)
  const mesh = new THREE.Mesh(geometry, material)
  mesh.layers.set(EFFECTS_LAYER)
  return mesh
}

/** 不再使用的材質：從清單移除並釋放 */
export function releaseNight(material) {
  materials.delete(material)
  glows.delete(material)
  material.dispose()
}

/** 白色的圓形漸層，顏色由材質決定；所有光暈共用（鳥瞰時角色頭上的標記也用） */
export function getHaloTexture() {
  if (haloTexture) return haloTexture
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = HALO_TEXTURE_SIZE
  const context = canvas.getContext('2d')
  const half = HALO_TEXTURE_SIZE / 2
  const gradient = context.createRadialGradient(half, half, 0, half, half, half)
  gradient.addColorStop(0, 'rgba(255, 255, 255, 1)')
  gradient.addColorStop(HALO_CORE, `rgba(255, 255, 255, ${HALO_CORE_ALPHA})`)
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0)')
  context.fillStyle = gradient
  context.fillRect(0, 0, HALO_TEXTURE_SIZE, HALO_TEXTURE_SIZE)
  haloTexture = new THREE.CanvasTexture(canvas)
  haloTexture.colorSpace = THREE.SRGBColorSpace
  return haloTexture
}
