// 雲霄飛車的列車外觀（roadmap 階段 7、spec 18.3）：之後可以整個換成 Blender 的 .glb，照同一個介面做
// 每一節：原點在軌道面的中間、正面朝 +Z、上面 +Y（單位公尺）；車身用每一節自己的顏色（instanceColor），底盤、座椅、扶手是固定的顏色
// 介面：{ object, setCar(i, position, quaternion), commit(), fitBounds(margin), seat（眼睛在車廂座標的位置）, dispose() }
import * as THREE from 'three'
import { styleConfig } from '../../config/style.js'
import { fitMovingBounds, mergePainted } from '../buildings/kit.js'
import { createMaterial, disposeMaterial } from '../materials.js'

// 一節車的零件（公尺）
const CAR = {
  length: 1.7,
  width: 1.2,
  chassis: { height: 0.18, y: 0.22 }, // 底盤
  wheel: { radius: 0.09, width: 0.08, x: 0.5, z: 0.6, sides: 10 }, // 輪子（騎在軌道上）
  side: { thickness: 0.1, height: 0.5 }, // 兩側的車身
  front: { thickness: 0.14, height: 0.72 }, // 前面的擋板
  back: { thickness: 0.14, height: 0.85 }, // 後面的椅背
  bench: { width: 1, height: 0.12, depth: 0.5, y: 0.5, z: -0.35 }, // 座椅
  bar: { radius: 0.035, y: 0.88, z: 0.1, sides: 8 }, // 安全扶手
  eye: { y: 1.3, z: -0.35 }, // 坐著的眼睛（座椅上面）
}

/** @param {number} count 一列幾節 */
export function createCoasterTrainModel(count) {
  const c = styleConfig.outer
  const top = CAR.chassis.y + CAR.chassis.height / 2 // 底盤上面
  const half = CAR.length / 2
  const sideX = CAR.width / 2 - CAR.side.thickness / 2
  // 車身（乘上每一節的顏色）
  const body = mergePainted([
    ...[-1, 1].map((s) => ({
      geometry: new THREE.BoxGeometry(CAR.side.thickness, CAR.side.height, CAR.length),
      at: { x: s * sideX, y: top + CAR.side.height / 2 },
    })),
    { geometry: new THREE.BoxGeometry(CAR.width, CAR.front.height, CAR.front.thickness), at: { y: top + CAR.front.height / 2, z: half - CAR.front.thickness / 2 } },
    { geometry: new THREE.BoxGeometry(CAR.width, CAR.back.height, CAR.back.thickness), at: { y: top + CAR.back.height / 2, z: -half + CAR.back.thickness / 2 } },
  ])
  // 底盤、輪子、座椅、扶手（固定顏色）
  const wheels = []
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) {
      wheels.push({
        geometry: new THREE.CylinderGeometry(CAR.wheel.radius, CAR.wheel.radius, CAR.wheel.width, CAR.wheel.sides),
        color: c.coasterChassis,
        at: { x: x * CAR.wheel.x, y: CAR.wheel.radius, z: z * CAR.wheel.z, rz: Math.PI / 2 },
      })
    }
  }
  const trim = mergePainted([
    { geometry: new THREE.BoxGeometry(CAR.width, CAR.chassis.height, CAR.length), color: c.coasterChassis, at: { y: CAR.chassis.y } },
    ...wheels,
    { geometry: new THREE.BoxGeometry(CAR.bench.width, CAR.bench.height, CAR.bench.depth), color: c.coasterSeat, at: { y: CAR.bench.y, z: CAR.bench.z } },
    {
      geometry: new THREE.CylinderGeometry(CAR.bar.radius, CAR.bar.radius, CAR.width - CAR.side.thickness * 2, CAR.bar.sides),
      color: c.coasterBar,
      at: { y: CAR.bar.y, z: CAR.bar.z, rz: Math.PI / 2 },
    },
  ])

  const material = createMaterial({ vertexColors: true })
  const object = new THREE.Group()
  const meshes = [body, trim].map((geometry) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count)
    mesh.castShadow = true
    object.add(mesh)
    return mesh
  })
  const tint = new THREE.Color()
  for (let i = 0; i < count; i++) meshes[0].setColorAt(i, tint.set(c.coasterCars[i % c.coasterCars.length]))
  const matrix = new THREE.Matrix4()
  const unit = new THREE.Vector3(1, 1, 1)

  return {
    object,
    seat: new THREE.Vector3(0, CAR.eye.y, CAR.eye.z),
    /** 第 i 節的位置與方向（列車所在座標系） */
    setCar(i, position, quaternion) {
      matrix.compose(position, quaternion, unit)
      for (const mesh of meshes) mesh.setMatrixAt(i, matrix)
    },
    commit() {
      for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true
    },
    /** 每一節都平均放在整條軌道上之後呼叫：包圍球照那時候算，再放大 margin（同 kit.js 的 fitMovingBounds） */
    fitBounds(margin) {
      for (const mesh of meshes) fitMovingBounds(mesh, margin)
    },
    dispose() {
      body.dispose()
      trim.dispose()
      disposeMaterial(material)
    },
  }
}
