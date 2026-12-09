// 自己家的互動道具外觀（roadmap 階段 5，程式生成，之後可以換成 Blender 模型）：聖誕樹的吊飾、蠟燭的火焰、聖誕大餐、毛線球
// 只管外觀；什麼時候掛上、點亮、擺上由 src/world/activities/home.js 控制
// - 吊飾、火焰：setScale(i, s) 設定第 i 個的大小（0 = 不見），彈出來、點亮的動畫由呼叫的人算
// - 大餐、毛線球：{ object, dispose() }，原點在桌面中間／球的底部
import * as THREE from 'three'
import { activityConfig } from '../../config/activities.js'
import { styleConfig } from '../../config/style.js'
import { createBuilder } from '../buildings/kit.js'
import { createMaterial, disposeMaterial } from '../materials.js'
import { createHalos, releaseNight } from '../nightGlow.js'
import { SELF_LIT } from '../postprocess/paperPost.js'

const SEGMENTS = 12
const CAP = { radius: 0.3, height: 0.35 } // 吊飾頂端的金屬蓋（佔球半徑的比例）
const FLAME_LAYERS = [1, 0.55] // 火焰外、內兩層的大小
const FLAME_SIDES = 8
const HALO_FROM = 0.5 // 火焰點到一半以上才有光暈
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0)
const FLICKER = { phase: 2.3, ratio: 0.37 } // 每根錯開、兩個頻率疊起來（晃動才不會太規律）

// 聖誕大餐（公尺；桌面中間為原點，+Z 朝窗戶）：桌上的兩根蠟燭在 x = ±0.18、z = 0，盤子都避開
const DINNER = {
  platter: { width: 0.36, depth: 0.25, height: 0.015, z: -0.27 }, // 放火雞的橢圓盤
  turkey: { radius: 0.12, squash: 0.62, stretch: 1.25, sink: 0.8 }, // 火雞（橢球：上下壓扁、左右拉長；sink：中心在壓扁後半徑的幾成高）
  drumstick: { radius: 0.035, length: 0.11, bone: 0.012, spread: 0.1, tilt: 0.7, boneAt: 0.6 }, // boneAt：骨頭在雞腿的哪裡（佔長度的比例）
  pudding: { radius: 0.085, z: 0.27, icing: 0.55, icingProud: 1.03, holly: 0.03, berry: 0.012 }, // 聖誕布丁（icing：糖霜蓋住上面幾成；icingProud：糖霜比布丁大一點）
  holly: { stretch: 1.6, flatten: 0.4, turn: 0.5, lift: 1 / 3 }, // 冬青葉（扁橢球，往兩邊斜）
  plates: { x: 0.4, radius: 0.12, height: 0.012, food: 0.05 }, // 兩邊座位前的盤子、盤子上的菜
  glasses: { x: 0.37, z: 0.2, radius: 0.03, height: 0.1, fill: 0.7, taper: 0.85, liquid: 1.01 }, // taper：杯底比杯口細；liquid：飲料比杯子大一點點（才看得到）
  cookies: { x: -0.2, z: 0.3, radius: 0.08, cookie: 0.025, thickness: 1 / 3, ring: 0.5, count: 4 }, // 一小盤餅乾（thickness 佔餅乾半徑；ring：排在盤子半徑的幾成）
}
const YARN = { strands: 3, tube: 0.12, tilt: 0.9 } // 纏在球上的幾圈毛線（tube 佔球半徑的比例）

/**
 * 聖誕樹的吊飾：金屬蓋＋彩色的球（一開始全部看不到）
 * @param {{ x: number, y: number, z: number, color: string }[]} spots 每個吊飾球的中心（呼叫的人的座標）
 */
export function createOrnamentsModel(spots) {
  const r = activityConfig.home.ornaments.radius
  const ballGeometry = new THREE.SphereGeometry(r, SEGMENTS, SEGMENTS / 2)
  const capGeometry = new THREE.CylinderGeometry(r * CAP.radius, r * CAP.radius, r * CAP.height, SEGMENTS / 2).translate(0, r + (r * CAP.height) / 2, 0)
  const ballMaterial = createMaterial()
  const capMaterial = createMaterial({ color: styleConfig.activities.ornamentCap })
  const balls = new THREE.InstancedMesh(ballGeometry, ballMaterial, spots.length)
  const caps = new THREE.InstancedMesh(capGeometry, capMaterial, spots.length)
  const color = new THREE.Color()
  const matrix = new THREE.Matrix4()
  spots.forEach((spot, i) => {
    balls.setColorAt(i, color.set(spot.color))
    balls.setMatrixAt(i, HIDDEN)
    caps.setMatrixAt(i, HIDDEN)
  })
  // 包圍球用全部掛上的樣子算（之後只有縮放，不會跑出去）
  for (const mesh of [balls, caps]) {
    spots.forEach((spot, i) => mesh.setMatrixAt(i, matrix.makeTranslation(spot.x, spot.y, spot.z)))
    mesh.computeBoundingSphere()
    spots.forEach((_spot, i) => mesh.setMatrixAt(i, HIDDEN))
    mesh.castShadow = true
  }
  const object = new THREE.Group()
  object.add(balls, caps)
  const scaleVector = new THREE.Vector3()
  const position = new THREE.Vector3()
  const quaternion = new THREE.Quaternion()

  return {
    object,
    /** 第 i 個吊飾的大小（0 = 看不到、1 = 掛好） */
    setScale(i, s) {
      const spot = spots[i]
      if (s <= 0) matrix.copy(HIDDEN)
      else matrix.compose(position.set(spot.x, spot.y, spot.z), quaternion, scaleVector.setScalar(s))
      balls.setMatrixAt(i, matrix)
      caps.setMatrixAt(i, matrix)
      balls.instanceMatrix.needsUpdate = true
      caps.instanceMatrix.needsUpdate = true
    },
    dispose() {
      ballGeometry.dispose()
      capGeometry.dispose()
      disposeMaterial(ballMaterial)
      disposeMaterial(capMaterial)
      balls.dispose()
      caps.dispose()
    },
  }
}

/**
 * 蠟燭的火焰：自己發亮的兩層小火焰，夜晚有光暈（一開始全部熄滅）
 * @param {THREE.Vector3[]} wicks 燭芯的位置（呼叫的人的座標）
 */
export function createCandleFlamesModel(wicks) {
  const c = activityConfig.home.candles
  const colors = styleConfig.interiors.flames
  const geometry = new THREE.ConeGeometry(1, 1, FLAME_SIDES).translate(0, 1 / 2, 0) // 底部在原點、高 1
  const layers = FLAME_LAYERS.map((size, layer) => {
    const material = new THREE.MeshBasicMaterial({ color: colors[layer === 0 ? 1 : 2], ...SELF_LIT })
    const mesh = new THREE.InstancedMesh(geometry, material, wicks.length)
    mesh.userData.size = size
    return mesh
  })
  const halos = wicks.map((w) => {
    const halo = createHalos([w.x, w.y + c.flame.height / 2, w.z], c.haloSize)
    halo.visible = false
    return halo
  })
  const object = new THREE.Group()
  object.add(...layers, ...halos)
  const scales = wicks.map(() => 0)
  const matrix = new THREE.Matrix4()
  const position = new THREE.Vector3()
  const quaternion = new THREE.Quaternion()
  const scaleVector = new THREE.Vector3()

  function place(elapsed) {
    wicks.forEach((w, i) => {
      const t = elapsed * c.flickerSpeed + i * FLICKER.phase
      const flicker = 1 + c.flicker * Math.sin(t) * Math.sin(t * FLICKER.ratio)
      for (const mesh of layers) {
        const size = mesh.userData.size * scales[i]
        if (size <= 0) {
          mesh.setMatrixAt(i, HIDDEN)
          continue
        }
        scaleVector.set(c.flame.radius * size, c.flame.height * size * flicker, c.flame.radius * size)
        mesh.setMatrixAt(i, matrix.compose(position.copy(w), quaternion, scaleVector))
      }
      halos[i].visible = scales[i] > HALO_FROM
    })
    for (const mesh of layers) mesh.instanceMatrix.needsUpdate = true
  }
  // 包圍球用全部點亮、火焰最高的樣子算一次（之後只有縮放和晃動，不會跑出去）
  scales.fill(1)
  place(0)
  for (const mesh of layers) {
    mesh.computeBoundingSphere()
    mesh.boundingSphere.radius += c.flame.height * c.flicker
  }
  scales.fill(0)
  place(0)

  return {
    object,
    /** 第 i 根蠟燭的火焰大小（0 = 熄滅、1 = 點亮） */
    setScale(i, s) {
      scales[i] = s
    },
    /** 每格：火焰晃動 */
    update(elapsed) {
      place(elapsed)
    },
    dispose() {
      geometry.dispose()
      for (const mesh of layers) {
        mesh.material.dispose()
        mesh.dispose()
      }
      for (const halo of halos) {
        halo.geometry.dispose()
        releaseNight(halo.material)
      }
    },
  }
}

/** 聖誕大餐：盤子上的烤火雞、聖誕布丁、兩份餐盤和飲料、一小盤餅乾（原點在桌面中間） */
export function createDinnerModel() {
  const d = DINNER
  const colors = styleConfig.activities.dinner
  const builder = createBuilder()
  const disc = (radius, height) => new THREE.CylinderGeometry(radius, radius, height, SEGMENTS * 2)

  // 火雞：橢圓盤、圓滾滾的身體、兩隻雞腿（骨頭套著白色紙套）
  const p = d.platter
  builder.solid(disc(1 / 2, p.height), colors.platter, { y: p.height / 2, z: p.z, sx: p.width, sz: p.depth })
  const t = d.turkey
  builder.solid(new THREE.SphereGeometry(t.radius, SEGMENTS, SEGMENTS / 2), colors.turkey, {
    y: p.height + t.radius * t.squash * t.sink,
    z: p.z,
    sy: t.squash,
    sx: t.stretch,
  })
  for (const side of [-1, 1]) {
    const k = d.drumstick
    const at = { x: side * k.spread, y: p.height + t.radius * t.squash, z: p.z }
    builder.solid(new THREE.CapsuleGeometry(k.radius, k.length - k.radius * 2, 2, SEGMENTS / 2), colors.turkey, { ...at, rz: side * k.tilt })
    builder.solid(new THREE.CylinderGeometry(k.bone, k.bone, k.length / 2, SEGMENTS / 2), colors.bone, {
      x: at.x + side * Math.sin(k.tilt) * k.length * k.boneAt,
      y: at.y + Math.cos(k.tilt) * k.length * k.boneAt,
      z: at.z,
      rz: side * k.tilt,
    })
  }

  // 聖誕布丁：深色的半球、上面淋白色糖霜、冬青葉和紅果子
  const pd = d.pudding
  builder.solid(new THREE.SphereGeometry(pd.radius, SEGMENTS, SEGMENTS / 2, 0, Math.PI * 2, 0, Math.PI / 2), colors.pudding, { z: pd.z })
  builder.solid(new THREE.SphereGeometry(pd.radius * pd.icingProud, SEGMENTS, SEGMENTS / 2, 0, Math.PI * 2, 0, (Math.PI * pd.icing) / 2), colors.icing, {
    z: pd.z,
  })
  const h = d.holly
  for (const side of [-1, 1]) {
    builder.solid(new THREE.SphereGeometry(pd.holly, SEGMENTS / 2, SEGMENTS / 4), colors.holly, {
      x: side * pd.holly,
      y: pd.radius + pd.holly * h.lift,
      z: pd.z,
      sx: h.stretch,
      sy: h.flatten,
      ry: side * h.turn,
    })
  }
  builder.solid(new THREE.SphereGeometry(pd.berry, SEGMENTS / 2, SEGMENTS / 4), colors.berry, { y: pd.radius + pd.berry, z: pd.z })

  // 兩邊座位前的餐盤（上面一小份菜）和飲料
  for (const side of [-1, 1]) {
    const pl = d.plates
    builder.solid(disc(pl.radius, pl.height), colors.platter, { x: side * pl.x, y: pl.height / 2 })
    builder.solid(new THREE.SphereGeometry(pl.food, SEGMENTS / 2, SEGMENTS / 4, 0, Math.PI * 2, 0, Math.PI / 2), colors.turkey, {
      x: side * pl.x,
      y: pl.height,
    })
    const g = d.glasses
    builder.solid(new THREE.CylinderGeometry(g.radius, g.radius * g.taper, g.height, SEGMENTS), colors.glass, { x: side * g.x, y: g.height / 2, z: g.z })
    builder.solid(new THREE.CylinderGeometry(g.radius * g.liquid, g.radius * g.taper * g.liquid, g.height * g.fill, SEGMENTS), colors.drink, {
      x: side * g.x,
      y: (g.height * g.fill) / 2,
      z: g.z,
    })
  }

  // 一小盤餅乾
  const ck = d.cookies
  builder.solid(disc(ck.radius, DINNER.plates.height), colors.platter, { x: ck.x, y: DINNER.plates.height / 2, z: ck.z })
  for (let i = 0; i < ck.count; i++) {
    const a = (i / ck.count) * Math.PI * 2
    const thickness = ck.cookie * ck.thickness
    builder.solid(disc(ck.cookie, thickness), colors.cookie, {
      x: ck.x + Math.cos(a) * ck.radius * ck.ring,
      y: DINNER.plates.height + thickness / 2,
      z: ck.z + Math.sin(a) * ck.radius * ck.ring,
    })
  }

  const built = builder.build()
  return { object: built.object, dispose: built.dispose }
}

/** 毛線球：紅色的球、纏著幾圈淺色的毛線（原點在球的底部） */
export function createYarnModel() {
  const r = activityConfig.home.pets.yarn.radius
  const colors = styleConfig.activities
  const builder = createBuilder()
  builder.solid(new THREE.SphereGeometry(r, SEGMENTS, SEGMENTS / 2), colors.yarn, { y: r })
  for (let i = 0; i < YARN.strands; i++) {
    builder.solid(new THREE.TorusGeometry(r, r * YARN.tube, SEGMENTS / 4, SEGMENTS * 2), colors.yarnStrand, {
      y: r,
      rx: YARN.tilt * i,
      ry: (Math.PI / YARN.strands) * i,
    })
  }
  const built = builder.build()
  return { object: built.object, dispose: built.dispose }
}

