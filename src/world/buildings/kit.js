// 建築的共用工具：零件依材質合併成少數幾個網格（減少 draw call），加上招牌、燈串、遮陽棚
// 建築模型的正面朝 +Z、原點在地面上的中心；擺到世界上時由區域（zones/）決定位置與方向
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { styleConfig } from '../../config/style.js'
import { townConfig } from '../../config/town.js'
import { createMaterial, disposeMaterial, paintGeometry } from '../materials.js'
import { createHalos, createNightMaterial, releaseNight } from '../nightGlow.js'

const BULB_WIDTH_SEGMENTS = 8
const BULB_HEIGHT_SEGMENTS = 6
const AWNING_THICKNESS = 0.12 // 遮陽棚的厚度

// 招牌
const SIGN_BOARD_DEPTH = 0.12 // 背板厚度
const SIGN_BOARD_MARGIN = 0.1 // 背板比招牌面大多少
const SIGN_FACE_LIFT = 0.01 // 招牌面浮在背板前面一點點，避免閃爍
const SIGN_TEXT_FILL = 0.86 // 文字最多佔招牌寬度的比例
const SIGN_FONT_RATIO = 0.56 // 字高佔招牌高度的比例
const SIGN_BORDER_RATIO = 0.08 // 邊框粗細佔招牌高度的比例
const SIGN_CORNER_RATIO = 0.2 // 圓角佔招牌高度的比例
const SIGN_TEXT_NUDGE = 0.04 // 文字往下挪一點（佔招牌高度），看起來才置中
const SIGN_ANISOTROPY = 8 // 斜看招牌時文字比較清楚（會自動降到顯示卡支援的上限）

const tmpPosition = new THREE.Vector3()
const tmpQuaternion = new THREE.Quaternion()
const tmpScale = new THREE.Vector3()
const tmpEuler = new THREE.Euler()

/** 位置、旋轉、縮放 { x, y, z, rx, ry, rz, sx, sy, sz }（都可省略）→ 矩陣 */
function matrixOf(at = {}) {
  tmpPosition.set(at.x ?? 0, at.y ?? 0, at.z ?? 0)
  tmpQuaternion.setFromEuler(tmpEuler.set(at.rx ?? 0, at.ry ?? 0, at.rz ?? 0))
  tmpScale.set(at.sx ?? 1, at.sy ?? 1, at.sz ?? 1)
  return new THREE.Matrix4().compose(tmpPosition, tmpQuaternion, tmpScale)
}

/** 合併前統一格式：不用索引、不需要貼圖座標 */
function prepare(geometry) {
  const result = geometry.index ? geometry.toNonIndexed() : geometry
  if (result !== geometry) geometry.dispose()
  result.deleteAttribute('uv')
  return result
}

function merge(list) {
  const merged = mergeGeometries(list)
  if (!merged) throw new Error('建築零件合併失敗：零件的屬性不一致')
  for (const geometry of list) geometry.dispose()
  return merged
}

/**
 * 零件上色、擺好位置後合併成一個幾何（只有幾何、不建立網格；例如角色要用 InstancedMesh 畫的零件）
 * @param {{ geometry: THREE.BufferGeometry, color?: string | null, at?: object }[]} parts color 為 null 表示幾何已經自己上好色
 */
export function mergePainted(parts) {
  return merge(
    parts.map(({ geometry, color = '#ffffff', at }) => {
      const result = prepare(geometry).applyMatrix4(matrixOf(at))
      return color === null ? result : paintGeometry(result, color)
    }),
  )
}

/**
 * 建築工具：零件放進來，最後 build() 依材質合併成一個 Group
 * 零件位置都在「目前的座標系」：begin({ x, y, z, ry }) 進入一個物件的座標系、end() 回到上一層
 * @param {object} [options]
 * @param {number} [options.bulbRadius] 燈泡大小
 */
export function createBuilder({ bulbRadius = townConfig.bulbRadius } = {}) {
  const solids = []
  const windows = []
  const panes = []
  const lamps = []
  const bulbs = [] // { position, color }
  const halos = new Map() // 光暈直徑 → [x, y, z, …]
  const signs = []
  const stack = [new THREE.Matrix4()]
  const current = () => stack[stack.length - 1]

  function place(geometry, at) {
    const result = prepare(geometry)
    result.applyMatrix4(current().clone().multiply(matrixOf(at)))
    return result
  }

  function point(x, y, z) {
    return new THREE.Vector3(x, y, z).applyMatrix4(current())
  }

  function begin(at) {
    stack.push(current().clone().multiply(matrixOf(at)))
  }

  function end() {
    stack.pop()
  }

  /** 一般零件；color 為 null 表示幾何已經自己上好色（例如條紋） */
  function solid(geometry, color, at) {
    const result = place(geometry, at)
    if (color !== null) paintGeometry(result, color)
    solids.push(result)
  }

  /** 招牌：at 是背板貼牆的位置，招牌面朝 +Z；kind 是 style.js signs 裡的樣式（shop／street） */
  function sign(text, { width, height, kind = 'shop' }, at) {
    const style = styleConfig.signs[kind]
    begin(at)
    solid(new THREE.BoxGeometry(width + SIGN_BOARD_MARGIN, height + SIGN_BOARD_MARGIN, SIGN_BOARD_DEPTH), style.border, {
      z: SIGN_BOARD_DEPTH / 2,
    })
    const material = createNightMaterial('sign', { map: drawSign(text, width, height, style) })
    const face = new THREE.Mesh(new THREE.PlaneGeometry(width, height), material)
    face.applyMatrix4(current().clone().multiply(matrixOf({ z: SIGN_BOARD_DEPTH + SIGN_FACE_LIFT })))
    signs.push(face)
    end()
  }

  function build() {
    const group = new THREE.Group()
    let solidMaterial = null
    if (solids.length) {
      solidMaterial = createMaterial({ vertexColors: true })
      const mesh = new THREE.Mesh(merge(solids), solidMaterial)
      mesh.castShadow = true
      mesh.receiveShadow = true
      group.add(mesh)
    }
    if (windows.length) group.add(new THREE.Mesh(merge(windows), createNightMaterial('window')))
    if (panes.length) group.add(new THREE.Mesh(merge(panes), createNightMaterial('pane')))
    if (lamps.length) group.add(new THREE.Mesh(merge(lamps), createNightMaterial('lamp')))

    let bulbMesh = null
    const bulbColors = bulbs.map((b) => new THREE.Color(b.color))
    if (bulbs.length) {
      const geometry = new THREE.SphereGeometry(bulbRadius, BULB_WIDTH_SEGMENTS, BULB_HEIGHT_SEGMENTS)
      bulbMesh = new THREE.InstancedMesh(geometry, createNightMaterial('bulb'), bulbs.length)
      const matrix = new THREE.Matrix4()
      bulbs.forEach((b, i) => {
        bulbMesh.setMatrixAt(i, matrix.makeTranslation(b.position.x, b.position.y, b.position.z))
        bulbMesh.setColorAt(i, bulbColors[i])
      })
      bulbMesh.computeBoundingSphere()
      group.add(bulbMesh)
    }
    for (const [size, positions] of halos) group.add(createHalos(positions, size))
    for (const face of signs) group.add(face)

    return {
      object: group,
      bulbs: bulbMesh, // 燈串（要做閃爍的話改它的 instanceColor）
      bulbColors, // 每顆燈泡原本的顏色
      dispose() {
        group.traverse((object) => {
          if (!object.geometry) return
          object.geometry.dispose()
          if (object.material === solidMaterial) {
            disposeMaterial(object.material)
          } else {
            if (signs.includes(object)) object.material.map.dispose()
            releaseNight(object.material)
          }
        })
      },
    }
  }

  return {
    begin,
    end,
    solid,
    sign,
    build,
    /** 目前座標系的一點 → builder 最外層的座標（記錄位置用，例如階段 5 要放東西的地方） */
    point,
    /** 夜晚會亮的窗戶 */
    window(geometry, at) {
      windows.push(place(geometry, at))
    },
    /** 從室內看出去的窗戶：白天亮、夜晚是夜空的深藍 */
    pane(geometry, at) {
      panes.push(place(geometry, at))
    },
    /** 夜晚會亮的燈（壁燈、路燈的燈罩） */
    lamp(geometry, at) {
      lamps.push(place(geometry, at))
    },
    /** 燈串的一顆燈泡 */
    bulb(x, y, z, color) {
      bulbs.push({ position: point(x, y, z), color })
    },
    /** 燈的光暈（夜晚才看得到）；size 是直徑 */
    halo(x, y, z, size = townConfig.haloSize) {
      const p = point(x, y, z)
      if (!halos.has(size)) halos.set(size, [])
      halos.get(size).push(p.x, p.y, p.z)
    },
  }
}

/** 一串燈泡：從 from 拉到 to（{ x, y, z }），中間往下垂 sag 公尺；顏色輪流用 style.js 的燈串顏色 */
export function addBulbString(builder, from, to, sag = 0) {
  const colors = styleConfig.town.bulbs
  const length = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z)
  const count = Math.max(2, Math.round(length / townConfig.bulbSpacing) + 1)
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1)
    builder.bulb(
      from.x + (to.x - from.x) * t,
      from.y + (to.y - from.y) * t - sag * Math.sin(Math.PI * t),
      from.z + (to.z - from.z) * t,
      colors[i % colors.length],
    )
  }
}

/**
 * 條紋遮陽棚：後緣貼在牆上（at 的位置），往 +Z 伸出 depth 公尺，前緣往下斜 tilt 弧度
 * @returns {{ y: number, z: number }} 前緣的位置（相對於 at），掛燈串用
 */
export function addAwning(builder, { width, depth, stripes, colors, tilt }, at) {
  const stripeWidth = width / stripes
  builder.begin(at)
  for (let i = 0; i < stripes; i++) {
    builder.solid(new THREE.BoxGeometry(stripeWidth, AWNING_THICKNESS, depth), colors[i % colors.length], {
      x: -width / 2 + (i + 0.5) * stripeWidth,
      y: (-Math.sin(tilt) * depth) / 2,
      z: (Math.cos(tilt) * depth) / 2,
      rx: tilt,
    })
  }
  builder.end()
  return { y: -Math.sin(tilt) * depth, z: Math.cos(tilt) * depth }
}

/**
 * 條紋上色：依每個三角形的中心決定顏色（條紋邊緣才會清楚）
 * stripeOf(x, y, z) 回傳一個數字，整數部分是第幾條；回傳不用索引、已上色的幾何
 */
export function paintStripes(geometry, colors, stripeOf) {
  const result = geometry.index ? geometry.toNonIndexed() : geometry
  if (result !== geometry) geometry.dispose()
  const position = result.attributes.position
  const palette = colors.map((c) => new THREE.Color(c))
  const data = new Float32Array(position.count * 3)
  for (let i = 0; i < position.count; i += 3) {
    const x = (position.getX(i) + position.getX(i + 1) + position.getX(i + 2)) / 3
    const y = (position.getY(i) + position.getY(i + 1) + position.getY(i + 2)) / 3
    const z = (position.getZ(i) + position.getZ(i + 1) + position.getZ(i + 2)) / 3
    const index = Math.floor(stripeOf(x, y, z))
    const color = palette[((index % palette.length) + palette.length) % palette.length]
    for (let k = 0; k < 3; k++) data.set([color.r, color.g, color.b], (i + k) * 3)
  }
  result.setAttribute('color', new THREE.BufferAttribute(data, 3))
  return result
}

/** 從 from 到 to（THREE.Vector3）的圓柱：纜繩、支架這類斜的細桿 */
export function addRod(builder, from, to, { radius, sides }, color) {
  const direction = to.clone().sub(from)
  const turn = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize()))
  const middle = from.clone().add(to).divideScalar(2)
  builder.solid(new THREE.CylinderGeometry(radius, radius, direction.length(), sides), color, { x: middle.x, y: middle.y, z: middle.z, rx: turn.x, ry: turn.y, rz: turn.z })
}

/** 顏色變暗（factor < 1） */
/**
 * 會動的 InstancedMesh（纜車椅子、摩天輪車廂、木馬、拉雪橇的狗）：用目前每一個的位置算包圍球，再放大 margin（公尺）
 * 之後每一個都在這個球裡動，就不會被錯誤裁掉；不用關掉裁切（關掉的話，走過一次之後在全島任何地方都要畫）
 * 要在每一個都擺好位置之後呼叫；沿著路線移動的，要先平均分布在路線上，margin 至少是相鄰兩個的間距
 */
export function fitMovingBounds(mesh, margin) {
  mesh.computeBoundingSphere()
  mesh.boundingSphere.radius += margin
}

export function shade(color, factor) {
  return new THREE.Color(color).multiplyScalar(factor)
}

/** 建築自己座標系的 Group（at：建築的位置與旋轉 { x, z, ry }）：放會動的零件，例如門 */
export function createFrame(at) {
  const frame = new THREE.Group()
  frame.position.set(at.x, 0, at.z)
  frame.rotation.y = at.ry ?? 0
  return frame
}

/** 物件自己座標系裡的碰撞物 → 世界座標（at：物件的位置與旋轉 { x, z, ry }） */
export function placeColliders(colliders, at) {
  const ry = at.ry ?? 0
  const cos = Math.cos(ry)
  const sin = Math.sin(ry)
  return colliders.map((c) => {
    const placed = { ...c, x: at.x + c.x * cos + c.z * sin, z: at.z - c.x * sin + c.z * cos }
    if (c.type === 'box') placed.rotation = (c.rotation ?? 0) + ry
    return placed
  })
}

// 招牌的文字畫在 canvas 上：圓角邊框、置中的文字，太長就縮小
function drawSign(text, width, height, style) {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * townConfig.signPixelsPerMeter)
  canvas.height = Math.round(height * townConfig.signPixelsPerMeter)
  const context = canvas.getContext('2d')
  const w = canvas.width
  const h = canvas.height
  const border = h * SIGN_BORDER_RATIO
  const corner = h * SIGN_CORNER_RATIO

  context.fillStyle = style.border
  context.beginPath()
  context.roundRect(0, 0, w, h, corner)
  context.fill()
  context.fillStyle = style.background
  context.beginPath()
  context.roundRect(border, border, w - border * 2, h - border * 2, Math.max(0, corner - border))
  context.fill()

  let size = h * SIGN_FONT_RATIO
  context.font = `${style.weight} ${size}px ${style.family}`
  const measured = context.measureText(text).width
  if (measured > w * SIGN_TEXT_FILL) {
    size *= (w * SIGN_TEXT_FILL) / measured
    context.font = `${style.weight} ${size}px ${style.family}`
  }
  context.fillStyle = style.text
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(text, w / 2, h / 2 + h * SIGN_TEXT_NUDGE)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = SIGN_ANISOTROPY
  return texture
}
