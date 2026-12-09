// 路人的外觀（roadmap 階段 3）：和玩家一樣的圓頭小人（spec 8，比例直接用 player.js 的 shape），
// 外套、毛帽、圍巾、膚色、身高每個人不一樣；全部的人用幾個 InstancedMesh 畫（crowd.js）
// 只管外觀；走路的邏輯在 src/world/npc/townsfolk.js，之後可以整個換成 Blender 模型
// 介面：createTownsfolkModel(looks) → { object, setPose(i, pose), commit(), setCount(n), dispose() }
//   looks[i]：{ coat, hat, accent, legs, skin, height（公尺） }
//   pose：{ x, y, z, heading（弧度）, bob（公尺）, legSwing, arms: [左, 右] }（見 crowd.js）
import * as THREE from 'three'
import { characterConfig } from '../../config/characters.js'
import { playerConfig } from '../../config/player.js'
import { createCrowd } from './crowd.js'

const HALF = 0.5
const HEAD_ROWS = 0.75 // 頭的球體上下分段數（佔繞一圈分段數的比例，同 playerModel.js）

export function createTownsfolkModel(looks) {
  const s = playerConfig.shape
  const seg = s.segments
  const capsule = (radius, totalLength) => new THREE.CapsuleGeometry(radius, Math.max(0, totalLength - radius * 2), seg / 4, seg)
  const sphere = (radius) => new THREE.SphereGeometry(radius, seg, seg / 2)

  // 以下高度都從臀部（body 的支點）算起，同 playerModel.js
  const neck = s.bodyHeight + s.neckGap
  const headY = neck + s.headRadius * s.headSink
  const hatY = headY + s.headRadius * s.hatLift
  const hatRadius = s.headRadius * s.hatScale
  const naturalHeight = s.legLength + hatY + hatRadius + s.pompomRadius

  const crowd = createCrowd({
    count: looks.length,
    rig: {
      legLength: s.legLength,
      hipSpread: s.hipSpread,
      shoulderSpread: s.shoulderSpread,
      shoulderHeight: s.shoulderHeight,
      armTilt: s.armTilt,
    },
    pieces: [
      {
        bone: 'body',
        tint: (i) => looks[i].coat,
        parts: [{ geometry: new THREE.CapsuleGeometry(s.bodyRadius, s.bodyLength, seg / 4, seg), at: { y: s.bodyHeight * HALF + s.bodyLift } }],
      },
      {
        bone: 'body',
        tint: (i) => looks[i].skin,
        parts: [
          { geometry: new THREE.SphereGeometry(s.headRadius, seg, seg * HEAD_ROWS), at: { y: headY } },
          ...[-1, 1].map((side) => ({
            geometry: sphere(s.eyeRadius),
            color: characterConfig.townsfolk.colors.eyes,
            at: { x: side * s.eyeSpread, y: headY + s.eyeLift, z: s.headRadius * s.eyeDepth },
          })),
        ],
      },
      {
        bone: 'body',
        tint: (i) => looks[i].hat,
        parts: [{ geometry: new THREE.SphereGeometry(hatRadius, seg, seg / 2, 0, Math.PI * 2, 0, Math.PI * HALF), at: { y: hatY } }],
      },
      {
        bone: 'body',
        tint: (i) => looks[i].accent,
        parts: [
          { geometry: new THREE.TorusGeometry(s.scarfRadius, s.scarfTube, seg / 2, seg), at: { y: neck, rx: Math.PI * HALF } },
          { geometry: sphere(s.pompomRadius), at: { y: hatY + hatRadius } },
        ],
      },
      { bone: 'arm', tint: (i) => looks[i].coat, parts: [{ geometry: capsule(s.armRadius, s.armLength), at: { y: -s.armLength * HALF } }] },
      { bone: 'arm', tint: (i) => looks[i].accent, parts: [{ geometry: sphere(s.mittenRadius), at: { y: -s.armLength } }] },
      { bone: 'leg', tint: (i) => looks[i].legs, parts: [{ geometry: capsule(s.legRadius, s.legLength), at: { y: -s.legLength * HALF } }] },
    ],
  })

  const scales = looks.map((look) => look.height / naturalHeight)
  return {
    object: crowd.object,
    /** 一個人的姿勢；bob 是公尺 */
    setPose(i, pose) {
      crowd.setPose(i, { ...pose, scale: scales[i], bob: (pose.bob ?? 0) / scales[i] })
    },
    commit: crowd.commit,
    setCount: crowd.setCount,
    dispose: crowd.dispose,
  }
}
