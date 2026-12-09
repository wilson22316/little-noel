// 郵局小精靈的外觀（roadmap 階段 3）：圓頭小人的比例，加上尖耳朵、往後倒的尖帽（帽尖有鈴鐺）、鋸齒領子、條紋襪子
// 幾個小精靈一起用 InstancedMesh 畫（crowd.js）；只管外觀，工作的動作在 src/world/interiors/postOffice.js
// 之後可以整個換成 Blender 模型
// 介面：createElfModels(elves) → { object, setPose(i, pose), commit(), dispose() }
//   elves[i]：{ suit, hat, carrying（手上抱著包裹） }；pose 同 crowd.js，bob 是公尺
import * as THREE from 'three'
import { characterConfig } from '../../config/characters.js'
import { paintStripes } from '../buildings/kit.js'
import { createCrowd } from './crowd.js'

const HALF = 0.5
const COLLAR_SIDES = 8 // 領子的邊數（看起來像鋸齒）
const EAR_SIDES = 6
const BUCKLE_DEPTH = 0.02
const HEAD_DROP = 0.55 // 帽緣在頭中心上方多高（佔頭半徑的比例）
const HEAD_ROWS = 0.75 // 頭的球體上下分段數（佔繞一圈分段數的比例）
const EAR_ROOT = 0.9 // 耳朵根部離頭中心多遠（佔頭半徑的比例）
const EYE_DEPTH = 0.9 // 眼睛在頭表面的深度（佔頭半徑的比例）
const BELT_PROUD = 1.04 // 腰帶比身體粗一點（倍數）
const SHOE_FORWARD = 0.3 // 鞋子往前凸出多少（佔鞋長的比例）
const PARCEL = { width: 0.3, height: 0.22, depth: 0.24, string: 0.03, y: 0.22, out: 0.26 } // 抱在胸前的包裹（out：往前多少）

export function createElfModels(elves) {
  const { shape: s, colors: c, height } = characterConfig.elf
  const seg = s.segments
  const capsule = (radius, totalLength) => new THREE.CapsuleGeometry(radius, Math.max(0, totalLength - radius * 2), seg / 4, seg)
  const sphere = (radius) => new THREE.SphereGeometry(radius, seg, seg / 2)

  // 以下高度都從臀部（body 的支點）算起
  const headY = s.bodyHeight + s.headLift
  const brimY = headY + s.headRadius * HEAD_DROP
  const hat = s.hat
  const tip = { y: brimY + hat.height * Math.cos(hat.tilt), z: -hat.height * Math.sin(hat.tilt) }
  const naturalHeight = s.legLength + tip.y + hat.bell
  const scale = height / naturalHeight

  // 頭：臉、尖耳朵、鼻子、眼睛；領子、腰帶、扣環、帽緣、鈴鐺（顏色固定，不隨人變）
  const fixedBody = [
    { geometry: new THREE.SphereGeometry(s.headRadius, seg, seg * HEAD_ROWS), color: c.skin, at: { y: headY } },
    ...[-1, 1].map((side) => {
      const direction = { x: side * Math.cos(s.ear.tilt), y: Math.sin(s.ear.tilt) }
      return {
        geometry: new THREE.ConeGeometry(s.ear.radius, s.ear.length, EAR_SIDES),
        color: c.skin,
        at: {
          x: side * s.headRadius * EAR_ROOT + (direction.x * s.ear.length) / 2,
          y: headY + (direction.y * s.ear.length) / 2,
          rz: -side * (Math.PI / 2 - s.ear.tilt),
        },
      }
    }),
    { geometry: sphere(s.nose), color: c.cheeks, at: { y: headY - s.nose, z: s.headRadius } },
    ...[-1, 1].map((side) => ({
      geometry: sphere(s.eye.radius),
      color: c.eyes,
      at: { x: side * s.eye.spread, y: headY + s.eye.lift, z: s.headRadius * EYE_DEPTH },
    })),
    {
      geometry: new THREE.CylinderGeometry(s.collar.radius, s.bodyRadius * HALF, s.collar.height, COLLAR_SIDES),
      color: c.collar,
      at: { y: s.bodyHeight - s.collar.height * HALF },
    },
    { geometry: new THREE.CylinderGeometry(s.bodyRadius * BELT_PROUD, s.bodyRadius * BELT_PROUD, s.belt.height, seg), color: c.belt, at: { y: s.belt.y } },
    {
      geometry: new THREE.BoxGeometry(s.belt.buckle, s.belt.buckle, BUCKLE_DEPTH),
      color: c.buckle,
      at: { y: s.belt.y, z: s.bodyRadius * BELT_PROUD },
    },
    { geometry: new THREE.TorusGeometry(hat.radius, hat.brim, seg / 2, seg), color: c.trim, at: { y: brimY, rx: Math.PI * HALF } },
    { geometry: sphere(hat.bell), color: c.bell, at: { y: tip.y, z: tip.z } },
  ]

  // 條紋襪子：橫條紋，一條 stripe 寬
  const stocking = paintStripes(capsule(s.legRadius, s.legLength), c.stockings, (_x, y) => y / s.stripe)

  const crowd = createCrowd({
    count: elves.length,
    rig: { legLength: s.legLength, hipSpread: s.hipSpread, shoulderSpread: s.shoulderSpread, shoulderHeight: s.shoulderHeight, armTilt: s.armTilt },
    pieces: [
      {
        bone: 'body',
        tint: (i) => elves[i].suit,
        parts: [{ geometry: new THREE.CapsuleGeometry(s.bodyRadius, s.bodyLength, seg / 4, seg), at: { y: s.bodyHeight * HALF } }],
      },
      {
        bone: 'body',
        tint: (i) => elves[i].hat,
        parts: [
          {
            geometry: new THREE.ConeGeometry(hat.radius, hat.height, seg),
            at: { y: brimY + (hat.height / 2) * Math.cos(hat.tilt), z: (-hat.height / 2) * Math.sin(hat.tilt), rx: -hat.tilt },
          },
        ],
      },
      { bone: 'body', parts: fixedBody },
      {
        bone: 'body',
        show: (i) => elves[i].carrying,
        parts: [
          {
            geometry: new THREE.BoxGeometry(PARCEL.width / scale, PARCEL.height / scale, PARCEL.depth / scale),
            color: c.parcel,
            at: { y: PARCEL.y / scale, z: PARCEL.out / scale },
          },
          {
            geometry: new THREE.BoxGeometry(PARCEL.string / scale, (PARCEL.height + PARCEL.string) / scale, (PARCEL.depth + PARCEL.string) / scale),
            color: c.string,
            at: { y: PARCEL.y / scale, z: PARCEL.out / scale },
          },
        ],
      },
      { bone: 'arm', tint: (i) => elves[i].suit, parts: [{ geometry: capsule(s.armRadius, s.armLength), at: { y: -s.armLength * HALF } }] },
      { bone: 'arm', parts: [{ geometry: sphere(s.hand), color: c.skin, at: { y: -s.armLength } }] },
      {
        bone: 'leg',
        parts: [
          { geometry: stocking, color: null, at: { y: -s.legLength * HALF } },
          {
            geometry: capsule(s.shoe.radius, s.shoe.length),
            color: c.shoes,
            at: { y: -s.legLength, z: s.shoe.length * SHOE_FORWARD, rx: Math.PI * HALF },
          },
        ],
      },
    ],
  })

  return {
    object: crowd.object,
    /** 一個小精靈的姿勢；bob 是公尺 */
    setPose(i, pose) {
      crowd.setPose(i, { ...pose, scale, bob: (pose.bob ?? 0) / scale })
    },
    commit: crowd.commit,
    dispose: crowd.dispose,
  }
}
