// 區域：聖誕樹農場 Evergreen Tree Farm（外圈西北，spec 2.2）
// 木頭拱門和圍籬、紅色穀倉（招牌 Fresh Cut Trees）、排成格子的聖誕樹田（InstancedMesh，一個 draw call）、穀倉前綁好網子的樹
// 復古小紅車停在這裡（交通工具在 vehicles/，不在區域裡）
import * as THREE from 'three'
import { outerConfig } from '../../config/outer.js'
import { styleConfig } from '../../config/style.js'
import { worldConfig } from '../../config/world.js'
import { getPlace } from '../../data/places.js'
import { addBarn } from '../buildings/cabins.js'
import { createBuilder, placeColliders } from '../buildings/kit.js'
import { addArch, addFence, createFirGeometry } from '../buildings/outdoor.js'
import { groundHeight } from '../ground.js'
import { facingToRy, frameToWorld, placeFrame } from '../layout.js'
import { createMaterial, disposeMaterial } from '../materials.js'
import { createRandom } from '../noise.js'

const TAU = Math.PI * 2
const FIELD_SEED = 4 // 樹田的亂數（加在世界的種子上）
const NET = { sides: 10, bands: 3, tube: 0.035, stump: 0.12 } // 綁好的樹：圓錐的邊數、網子的圈數與粗細、樹幹露出多長

export function createZone() {
  const place = getPlace('tree-farm')
  const f = outerConfig.treeFarm
  const frame = placeFrame(place)
  const ground = (x, z) => {
    const w = frameToWorld(frame, x, z)
    return groundHeight(w.x, w.z)
  }

  const builder = createBuilder()
  const colliders = []
  colliders.push(...addArch(builder, place.name, { at: { z: f.arch.z } }))
  for (const side of [-1, 1]) {
    colliders.push(addFence(builder, { x: side * f.fence.from, z: f.fence.z }, { x: side * f.fence.to, z: f.fence.z }, f.fence))
  }

  const barnAt = { x: f.barn.x, z: f.barn.z, ry: facingToRy(f.barn.facing) }
  builder.begin(barnAt)
  colliders.push(...placeColliders(addBarn(builder, f.barn, place.signs.barn), barnAt))
  builder.end()
  colliders.push(...addNettedTrees(builder, f.nettedTrees, ground))

  const built = builder.build()
  const fields = createFields(f, ground)
  colliders.push(...fields.colliders)

  const local = new THREE.Group()
  local.position.set(frame.x, 0, frame.z)
  local.rotation.y = frame.ry
  local.add(built.object, fields.mesh)

  return {
    object: local,
    colliders: placeColliders(colliders, frame),
    dispose() {
      built.dispose()
      fields.dispose()
    },
  }
}

// 聖誕樹田：每塊排成格子，每棵大小、位置、方向有一點隨機（固定種子，每次都一樣）
function createFields(f, ground) {
  const random = createRandom(worldConfig.seed + FIELD_SEED)
  const spots = []
  for (const field of f.fields) {
    for (let column = 0; column < field.columns; column++) {
      for (let row = 0; row < field.rows; row++) {
        const scale = f.tree.minScale + random() * (f.tree.maxScale - f.tree.minScale)
        const x = field.x + column * f.treeSpacing + (random() - 1 / 2) * f.tree.jitter
        const z = field.z - row * f.treeSpacing + (random() - 1 / 2) * f.tree.jitter
        spots.push({ x, z, scale, turn: random() * TAU })
      }
    }
  }
  const geometry = createFirGeometry()
  const material = createMaterial({ vertexColors: true })
  const mesh = new THREE.InstancedMesh(geometry, material, spots.length)
  mesh.castShadow = true
  mesh.receiveShadow = true
  const dummy = new THREE.Object3D()
  spots.forEach((spot, i) => {
    dummy.position.set(spot.x, ground(spot.x, spot.z), spot.z)
    dummy.rotation.set(0, spot.turn, 0)
    dummy.scale.setScalar(spot.scale)
    dummy.updateMatrix()
    mesh.setMatrixAt(i, dummy.matrix)
  })
  mesh.computeBoundingSphere()
  return {
    mesh,
    colliders: spots.map((spot) => ({ type: 'circle', x: spot.x, z: spot.z, r: f.tree.colliderRadius * spot.scale })),
    dispose() {
      geometry.dispose()
      disposeMaterial(material)
    },
  }
}

// 用網子綁好、靠在穀倉前的樹：細長的綠色圓錐，外面幾圈網子，往穀倉那邊斜靠
function addNettedTrees(builder, n, ground) {
  const colors = styleConfig.outer
  return n.zs.map((z) => {
    builder.begin({ x: n.x, y: ground(n.x, z), z, rz: n.lean })
    builder.solid(new THREE.CylinderGeometry(NET.tube * 2, NET.tube * 2, NET.stump * 2, NET.sides), styleConfig.trunkColor, { y: NET.stump })
    builder.solid(new THREE.ConeGeometry(n.radius, n.height, NET.sides), colors.firGreen, { y: NET.stump + n.height / 2 })
    for (let i = 1; i <= NET.bands; i++) {
      const f = i / (NET.bands + 1)
      builder.solid(new THREE.TorusGeometry(n.radius * (1 - f), NET.tube, NET.sides / 2, NET.sides), colors.net, { y: NET.stump + n.height * f, rx: Math.PI / 2 })
    }
    builder.end()
    return { type: 'circle', x: n.x, z, r: n.radius }
  })
}
