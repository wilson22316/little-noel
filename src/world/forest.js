// 外圈的松樹林：用 InstancedMesh 一次畫很多棵，分成扇形方便略過看不到的部分
// 外圈區域的空地和支路（階段 4）不長樹
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { outerConfig } from '../config/outer.js'
import { styleConfig } from '../config/style.js'
import { worldConfig } from '../config/world.js'
import { groundHeight, isOuterClearing } from './ground.js'
import { createMaterial, paintGeometry } from './materials.js'
import { createRandom, fbm } from './noise.js'

const CLEARING_NOISE_OCTAVES = 2 // 空地分布雜訊的層數
const TRUNK_TOP_RATIO = 0.8 // 樹幹頂端比底部細一點
const TRUNK_SIDES = 6

export function createForest() {
  const group = new THREE.Group()
  const material = createMaterial({ vertexColors: true })
  let geometry = null
  let colliders = []

  function build() {
    for (const child of [...group.children]) {
      child.dispose()
      group.remove(child)
    }
    geometry?.dispose()
    geometry = buildPineGeometry()
    const trees = placeTrees()
    colliders = trees.map((t) => ({ x: t.x, z: t.z, r: worldConfig.forest.colliderRadius * t.scale }))

    // 依方位分到各扇形
    const sectorCount = worldConfig.forest.sectors
    const sectors = Array.from({ length: sectorCount }, () => [])
    for (const tree of trees) {
      const turn = (Math.atan2(tree.x, -tree.z) / (Math.PI * 2) + 1) % 1
      sectors[Math.floor(turn * sectorCount) % sectorCount].push(tree)
    }

    const dummy = new THREE.Object3D()
    for (const list of sectors) {
      if (list.length === 0) continue
      const mesh = new THREE.InstancedMesh(geometry, material, list.length)
      list.forEach((tree, i) => {
        dummy.position.set(tree.x, tree.y, tree.z)
        dummy.rotation.y = tree.rotation
        dummy.scale.setScalar(tree.scale)
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
      })
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
      mesh.castShadow = true
      mesh.receiveShadow = true
      group.add(mesh)
    }
  }

  return {
    object: group,
    build,
    /** 每棵樹的碰撞圓 { x, z, r } */
    get colliders() {
      return colliders
    },
  }
}

// 一棵松樹：樹葉圓錐＋樹頂積雪＋樹幹，合併成一個幾何（用頂點色上色）
function buildPineGeometry() {
  const p = worldConfig.pine
  const foliageTop = p.foliageBase + p.foliageHeight

  const foliage = new THREE.ConeGeometry(p.foliageRadius, p.foliageHeight, p.sides)
  foliage.translate(0, p.foliageBase + p.foliageHeight / 2, 0)
  paintGeometry(foliage, styleConfig.pineColor)

  const snow = new THREE.ConeGeometry(p.snowRadius, p.snowHeight, p.sides)
  snow.translate(0, foliageTop + p.snowRise - p.snowHeight / 2, 0)
  paintGeometry(snow, styleConfig.pineSnowColor)

  const trunk = new THREE.CylinderGeometry(p.trunkRadius * TRUNK_TOP_RATIO, p.trunkRadius, p.trunkHeight, TRUNK_SIDES)
  trunk.translate(0, p.trunkHeight / 2, 0)
  paintGeometry(trunk, styleConfig.trunkColor)

  const merged = mergeGeometries([foliage, snow, trunk])
  foliage.dispose()
  snow.dispose()
  trunk.dispose()
  return merged
}

// 在外圈隨機找位置：避開空地（雜訊的林間空地、外圈區域）、彼此保持距離
function placeTrees() {
  const f = worldConfig.forest
  const random = createRandom(worldConfig.seed)
  const trees = []
  const grid = new Map() // 用格子加速「附近有沒有樹」的檢查
  const cell = f.minSpacing
  const key = (gx, gz) => `${gx},${gz}`

  for (let i = 0; i < f.attempts && trees.length < f.count; i++) {
    // 在圓環內均勻分布
    const r = Math.sqrt(f.innerRadius ** 2 + random() * (f.outerRadius ** 2 - f.innerRadius ** 2))
    const a = random() * Math.PI * 2
    const x = r * Math.sin(a)
    const z = -r * Math.cos(a)
    if (fbm(x * f.clearingScale, z * f.clearingScale, CLEARING_NOISE_OCTAVES) < f.clearingThreshold) continue
    if (isOuterClearing(x, z, outerConfig.treeMargin)) continue

    const gx = Math.floor(x / cell)
    const gz = Math.floor(z / cell)
    let crowded = false
    for (let dx = -1; dx <= 1 && !crowded; dx++) {
      for (let dz = -1; dz <= 1 && !crowded; dz++) {
        for (const other of grid.get(key(gx + dx, gz + dz)) ?? []) {
          if (Math.hypot(other.x - x, other.z - z) < f.minSpacing) {
            crowded = true
            break
          }
        }
      }
    }
    if (crowded) continue

    const tree = {
      x,
      z,
      y: groundHeight(x, z),
      scale: f.minScale + random() * (f.maxScale - f.minScale),
      rotation: random() * Math.PI * 2,
    }
    trees.push(tree)
    const k = key(gx, gz)
    if (!grid.has(k)) grid.set(k, [])
    grid.get(k).push(tree)
  }
  return trees
}
