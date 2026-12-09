// 階段 5 共用的小道具外觀（程式生成，之後可以換成 Blender 模型）：禮物盒、給聖誕老人的信、背上的禮物袋
// 介面都是 { object, dispose() }：禮物盒的原點在底部中間，信的原點在中心（平放、正面朝上），禮物袋的原點在背上
// 位置、動畫由用到的人控制（玩家拿著、丟進煙囪、飛進郵筒）
import * as THREE from 'three'
import { activityConfig } from '../../config/activities.js'
import { styleConfig } from '../../config/style.js'
import { createBuilder } from '../buildings/kit.js'
import { createGiftBagModel } from '../teleport/giftBagModel.js'

const RIBBON = 0.18 // 緞帶寬度（佔禮物邊長的比例）
const RIBBON_PROUD = 0.02 // 緞帶比盒子凸出多少（佔邊長的比例）
const BOW = { radius: 0.14, tube: 0.05, tilt: 0.6, segments: 12 } // 蝴蝶結的兩個圈（佔邊長的比例）
const GIFT_HEIGHT = 0.85 // 禮物盒的高度（佔邊長的比例）
const ENVELOPE = { width: 0.24, depth: 0.16, height: 0.012, seal: 0.025, flap: 0.6 } // 信封（公尺）；flap：封口的三角形佔深度的比例
const SEAL_SIDES = 10

/**
 * 禮物盒：盒子、十字緞帶、上面的蝴蝶結；height 是盒子的高度（公尺）
 * @param {number} size 邊長（公尺）
 * @param {{ box: string, ribbon: string }} [colors]
 */
export function createGiftBoxModel(size, colors = styleConfig.activities.gift) {
  const builder = createBuilder()
  const height = size * GIFT_HEIGHT
  const proud = size * (1 + RIBBON_PROUD * 2)
  builder.solid(new THREE.BoxGeometry(size, height, size), colors.box, { y: height / 2 })
  builder.solid(new THREE.BoxGeometry(size * RIBBON, height + size * RIBBON_PROUD, proud), colors.ribbon, { y: height / 2 })
  builder.solid(new THREE.BoxGeometry(proud, height + size * RIBBON_PROUD, size * RIBBON), colors.ribbon, { y: height / 2 })
  for (const side of [-1, 1]) {
    builder.solid(new THREE.TorusGeometry(size * BOW.radius, size * BOW.tube, BOW.segments / 2, BOW.segments), colors.ribbon, {
      x: side * size * BOW.radius,
      y: height + size * BOW.radius * Math.cos(BOW.tilt),
      rz: side * BOW.tilt,
    })
  }
  const built = builder.build()
  return { object: built.object, dispose: built.dispose, height }
}

/** 給聖誕老人的信：白色信封、封口的三角形、紅色封蠟（平放，正面朝上）；depth 是信封短邊的長度（公尺） */
export function createEnvelopeModel() {
  const e = ENVELOPE
  const colors = styleConfig.activities
  const builder = createBuilder()
  builder.solid(new THREE.BoxGeometry(e.width, e.height, e.depth), colors.envelope, {})
  const flap = new THREE.Shape()
  flap.moveTo(-e.width / 2, 0)
  flap.lineTo(e.width / 2, 0)
  flap.lineTo(0, -e.depth * e.flap)
  flap.closePath()
  builder.solid(new THREE.ShapeGeometry(flap), styleConfig.town.cream, { y: e.height / 2 + e.height / 4, z: -e.depth / 2, rx: -Math.PI / 2 })
  builder.solid(new THREE.CylinderGeometry(e.seal, e.seal, e.height, SEAL_SIDES), colors.seal, {
    y: e.height,
    z: -e.depth / 2 + e.depth * e.flap,
  })
  const built = builder.build()
  return { object: built.object, dispose: built.dispose, depth: e.depth }
}

/** 背上的禮物袋：傳送動畫的禮物袋縮小（綁起來）；原點在背上（玩家外觀的 anchors.back） */
export function createSackModel() {
  const bag = createGiftBagModel()
  const s = activityConfig.carry.sack
  const object = new THREE.Group()
  bag.object.scale.setScalar(s.scale)
  bag.object.rotation.x = -s.tilt // 上面往後倒，靠在背上
  bag.object.position.set(0, -s.drop, -s.back)
  object.add(bag.object)
  return { object, dispose: bag.dispose }
}
