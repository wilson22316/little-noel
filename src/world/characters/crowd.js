// 一群圓頭小人（路上的路人、郵局的小精靈）共用的畫法：同一種零件用一個 InstancedMesh 畫所有人，減少 draw call
// 只管怎麼畫；每個人的位置、面向、手腳角度由呼叫的人每格用 setPose() 設定，最後 commit()
// 骨架（同 playerModel.js）：腳底在原點、面向 +Z；body 以臀部為支點（上下彈、前傾），手臂接在 body 的肩膀，腿接在臀部
import * as THREE from 'three'
import { mergePainted } from '../buildings/kit.js'
import { createMaterial, disposeMaterial } from '../materials.js'

const SIDES = [-1, 1] // 左、右（手腳的第 0、1 個）
const X_AXIS = new THREE.Vector3(1, 0, 0)
const Y_AXIS = new THREE.Vector3(0, 1, 0)
const UNIT = new THREE.Vector3(1, 1, 1)
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0)

/**
 * @param {object} options
 * @param {{ legLength: number, hipSpread: number, shoulderSpread: number, shoulderHeight: number, armTilt: number }} options.rig
 *   骨架的位置（模型單位）：shoulderHeight 從腳底算
 * @param {{ bone: 'body'|'leg'|'arm', parts: object[], tint?: (i: number) => string, show?: (i: number, side: number) => boolean }[]} options.pieces
 *   零件：同一個 bone、同一種顏色來源的零件合併成一片（parts 同 kit.js 的 mergePainted，座標是 bone 自己的座標）；
 *   tint 是每個人自己的顏色，會乘上零件的顏色（零件沒給顏色就是白色＝直接用 tint）；show 回傳 false 的那個人不畫這片
 * @param {number} options.count 最多幾個人
 * @param {boolean} [options.castShadow]
 */
export function createCrowd({ rig, pieces, count, castShadow = true }) {
  const group = new THREE.Group()
  const color = new THREE.Color()
  const meshes = pieces.map((piece) => {
    const perPerson = piece.bone === 'body' ? 1 : SIDES.length
    const material = createMaterial({ vertexColors: true })
    const mesh = new THREE.InstancedMesh(mergePainted(piece.parts), material, count * perPerson)
    mesh.frustumCulled = false // 人分散在各處，包圍球不準；人數少，全部畫
    mesh.castShadow = castShadow
    if (piece.tint) {
      for (let i = 0; i < count; i++) {
        color.set(piece.tint(i))
        for (let k = 0; k < perPerson; k++) mesh.setColorAt(i * perPerson + k, color)
      }
    }
    group.add(mesh)
    return { mesh, material, bone: piece.bone, perPerson, show: piece.show }
  })

  const root = new THREE.Matrix4()
  const body = new THREE.Matrix4()
  const local = new THREE.Matrix4()
  const legs = SIDES.map(() => new THREE.Matrix4())
  const arms = SIDES.map(() => new THREE.Matrix4())
  const position = new THREE.Vector3()
  const rotation = new THREE.Quaternion()
  const scale = new THREE.Vector3()
  const euler = new THREE.Euler()

  /**
   * 一個人的姿勢
   * @param {number} i 第幾個人
   * @param {object} pose
   * @param {number} pose.x
   * @param {number} pose.y 腳底高度
   * @param {number} pose.z
   * @param {number} pose.heading 面向的方位角（弧度，0 = 北、順時針）
   * @param {number} pose.scale 模型單位換成公尺的倍數
   * @param {number} [pose.bob] 身體上下彈（模型單位）
   * @param {number} [pose.lean] 身體前傾（弧度）
   * @param {number} [pose.legSwing] 腿擺動的角度（左腿往後為正，右腿相反）
   * @param {number[]} [pose.arms] 左右手繞肩膀前後轉的角度（負的是往前舉）
   * @param {boolean} [pose.hidden] 不畫這個人
   */
  function setPose(i, pose) {
    if (pose.hidden) {
      for (const m of meshes) for (let k = 0; k < m.perPerson; k++) m.mesh.setMatrixAt(i * m.perPerson + k, HIDDEN)
      return
    }
    root.compose(position.set(pose.x, pose.y, pose.z), rotation.setFromAxisAngle(Y_AXIS, Math.PI - pose.heading), scale.setScalar(pose.scale))
    body.multiplyMatrices(root, local.compose(position.set(0, rig.legLength + (pose.bob ?? 0), 0), rotation.setFromAxisAngle(X_AXIS, pose.lean ?? 0), UNIT))
    const swing = pose.legSwing ?? 0
    SIDES.forEach((side, k) => {
      local.compose(position.set(side * rig.hipSpread, rig.legLength, 0), rotation.setFromAxisAngle(X_AXIS, k === 0 ? swing : -swing), UNIT)
      legs[k].multiplyMatrices(root, local)
      euler.set(pose.arms?.[k] ?? 0, 0, side * rig.armTilt)
      local.compose(position.set(side * rig.shoulderSpread, rig.shoulderHeight - rig.legLength, 0), rotation.setFromEuler(euler), UNIT)
      arms[k].multiplyMatrices(body, local)
    })
    for (const m of meshes) {
      for (let k = 0; k < m.perPerson; k++) {
        const matrix = m.bone === 'body' ? body : m.bone === 'leg' ? legs[k] : arms[k]
        const visible = !m.show || m.show(i, m.perPerson === 1 ? 0 : SIDES[k])
        m.mesh.setMatrixAt(i * m.perPerson + k, visible ? matrix : HIDDEN)
      }
    }
  }

  return {
    object: group,
    setPose,
    /** 這一格的姿勢都設定好了：上傳到顯示卡 */
    commit() {
      for (const { mesh } of meshes) mesh.instanceMatrix.needsUpdate = true
    },
    /** 只畫前面幾個人（畫質改變時） */
    setCount(n) {
      for (const m of meshes) m.mesh.count = Math.min(count, n) * m.perPerson
    },
    dispose() {
      for (const m of meshes) {
        m.mesh.geometry.dispose()
        disposeMaterial(m.material)
        m.mesh.dispose()
      }
    },
  }
}
