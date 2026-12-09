// 區域：雪山滑雪場 Snowcap Slopes（外圈北，spec 2.2）
// 雪山本身是地形（ground.js：走得上去、從遠處也看得到）；這裡放入口拱門、山腳的小木屋、
// 雙人纜車（椅子沿著纜繩繞圈）、滑雪道兩側的標示桿、幾個沿著滑雪道 S 形滑下來的人
// 區域裡的東西用區域自己的座標（outer.js），整組放進一個 Group 再擺到世界上
import * as THREE from 'three'
import { outerConfig } from '../../config/outer.js'
import { styleConfig } from '../../config/style.js'
import { getPlace } from '../../data/places.js'
import { addSkiLodge } from '../buildings/cabins.js'
import { addRod, createBuilder, fitMovingBounds, mergePainted, placeColliders } from '../buildings/kit.js'
import { addArch, addLampPost, addSnowman } from '../buildings/outdoor.js'
import { groundHeight } from '../ground.js'
import { facingToRy, frameToWorld, placeFrame } from '../layout.js'
import { createMaterial, disposeMaterial } from '../materials.js'

const TAU = Math.PI * 2
const STATION = { post: 0.3, roof: 0.35, snow: 0.18, wheelTube: 0.12, wheelSegments: 32, machine: 1.4, footing: 8 } // 站：柱子、屋頂與屋頂積雪的厚度、大輪子、機房大小、石座往下埋多深（站在斜坡上）
const TOWER = { radius: 0.32, sides: 10, arm: 0.35, armOver: 0.5, top: 0.6, colliderRadius: 0.5 } // 支柱：粗細、橫桿厚度與超出纜繩多少、柱頂高出纜繩多少
const CABLE = { radius: 0.05, sides: 5 }
const CHAIR = { width: 1.2, depth: 0.5, seat: 0.1, back: 0.55, rod: 0.05, bar: 0.04, barHeight: 0.85 } // 椅子：寬、深、座墊厚度、椅背高、吊桿與安全桿粗細、安全桿高度
const MARKER = { height: 1.6, radius: 0.05, sides: 6, band: 0.5 } // 滑雪道的標示桿（band：上面幾成有顏色）
const SKIER = { lean: 0.35, turnLean: 0.3 } // 滑雪的人：身體往前傾、轉彎時往內倒（弧度）
// 滑雪的人的零件（公尺，原點在雪板底部、面向 +Z，身高約 1.7）；x 是左右兩邊離中線多遠，tilt 是往前或往後斜（弧度）
const SKIER_PARTS = {
  torso: { radius: 0.2, length: 0.35, y: 1.05, z: 0.05 },
  arm: { radius: 0.07, length: 0.4, x: 0.27, y: 0.98, z: 0.15, tilt: -0.9 },
  leg: { radius: 0.08, length: 0.55, x: 0.13, y: 0.45, z: 0.08, tilt: 0.3 },
  ski: { width: 0.11, thickness: 0.03, length: 1.6, x: 0.13, z: 0.2 },
  head: { radius: 0.15, y: 1.5, z: 0.12 },
  helmet: { radius: 0.165, y: 1.53, z: 0.11 },
  pole: { radius: 0.015, length: 1.1, x: 0.36, y: 0.5, tilt: 0.4 },
  segments: { cap: 4, radial: 8, sphere: 10, pole: 4 },
}

export function createZone() {
  const place = getPlace('ski')
  const s = outerConfig.ski
  const frame = placeFrame(place)
  const ground = (x, z) => {
    const w = frameToWorld(frame, x, z)
    return groundHeight(w.x, w.z)
  }

  const builder = createBuilder()
  const colliders = []
  colliders.push(...addArch(builder, place.name, { at: { z: s.arch.z } }))

  // 山腳的小木屋
  const lodgeAt = { x: s.lodge.x, z: s.lodge.z, ry: facingToRy(s.lodge.facing) }
  builder.begin(lodgeAt)
  colliders.push(...placeColliders(addSkiLodge(builder, s.lodge, place.signs.lodge), lodgeAt))
  builder.end()

  colliders.push(addSnowman(builder, { x: s.snowman.x, z: s.snowman.z, ry: Math.PI }))
  for (const lamp of s.lamps) colliders.push(addLampPost(builder, lamp.x, lamp.z))

  const lift = addLift(builder, s.lift, ground, colliders)
  const piste = new THREE.CatmullRomCurve3(s.piste.path.map((p) => new THREE.Vector3(p.x, 0, p.z)))
  addPisteMarkers(builder, piste, s.piste, ground)

  const built = builder.build()
  const chairs = createChairs(s.lift)
  const skiers = createSkiers(s.piste.skiers)

  const local = new THREE.Group() // 區域的座標系
  local.position.set(frame.x, 0, frame.z)
  local.rotation.y = frame.ry
  local.add(built.object, chairs.mesh, skiers.object)

  // 每格：椅子沿著纜繩移動、滑雪的人往下滑
  const dummy = new THREE.Object3D()
  const point = {}
  function updateChairs(elapsed) {
    const spacing = lift.length / s.lift.chairs
    for (let i = 0; i < s.lift.chairs; i++) {
      lift.at(elapsed * s.lift.speed + i * spacing, point)
      dummy.position.set(point.x, point.y, point.z)
      dummy.rotation.set(0, Math.atan2(point.dx, point.dz), 0)
      dummy.updateMatrix()
      chairs.mesh.setMatrixAt(i, dummy.matrix)
    }
    chairs.mesh.instanceMatrix.needsUpdate = true
  }

  const pisteLength = piste.getLength()
  const at = new THREE.Vector3()
  const tangent = new THREE.Vector3()
  function updateSkiers(elapsed) {
    const p = s.piste
    for (let i = 0; i < p.skiers; i++) {
      const f = (elapsed / p.runSeconds + i / p.skiers) % 1
      piste.getPointAt(f, at)
      piste.getTangentAt(f, tangent)
      const wave = f * p.weaves * TAU
      const side = Math.sin(wave) * p.weave // S 形：往滑雪道的左右擺
      const x = at.x - tangent.z * side
      const z = at.z + tangent.x * side
      // 前進方向：沿著滑雪道，再加上左右擺的方向
      const swing = (Math.cos(wave) * p.weave * p.weaves * TAU) / pisteLength
      const dx = tangent.x - tangent.z * swing
      const dz = tangent.z + tangent.x * swing
      dummy.position.set(x, ground(x, z), z)
      dummy.rotation.set(SKIER.lean, Math.atan2(dx, dz), -Math.sin(wave) * SKIER.turnLean, 'YXZ') // 轉彎時往彎的內側倒
      dummy.updateMatrix()
      skiers.setMatrixAt(i, dummy.matrix)
    }
    skiers.commit()
  }
  // 椅子、滑雪的人一開始平均分布在路線上：包圍球再放大一個間距，之後移動到哪裡都在球裡（不會被錯誤裁掉）
  updateChairs(0)
  updateSkiers(0)
  fitMovingBounds(chairs.mesh, lift.length / s.lift.chairs)
  skiers.fitBounds(pisteLength / s.piste.skiers + s.piste.weave)

  return {
    object: local,
    colliders: placeColliders(colliders, frame),
    update(dt, elapsed) {
      updateChairs(elapsed)
      updateSkiers(elapsed)
    },
    dispose() {
      built.dispose()
      chairs.dispose()
      skiers.dispose()
    },
  }
}

/**
 * 雙人纜車的站、支柱、纜繩（靜態，加進 builder）
 * @returns {{ length: number, at: (s: number, out: object) => void }} 椅子繞的那一圈：全長，和第 s 公尺的位置與前進方向
 */
function addLift(builder, l, ground, colliders) {
  const colors = styleConfig.outer
  const B = l.bottom
  const T = l.top
  const run = Math.hypot(T.x - B.x, T.z - B.z)
  const u = { x: (T.x - B.x) / run, z: (T.z - B.z) / run } // 往山上
  const p = { x: u.z, z: -u.x } // 上行纜繩那一側
  const half = l.gauge / 2
  const yB = ground(B.x, B.z) + l.cableHeight
  const yT = ground(T.x, T.z) + l.cableHeight
  const ry = Math.atan2(u.x, u.z) // 站的座標：+Z 往山上

  // 兩端的站：四根柱子撐著屋頂，裡面有讓纜繩轉彎的大輪子和機房；站下面墊一塊石座（站在斜坡上不會懸空）
  for (const [spot, cableY] of [
    [B, yB],
    [T, yT],
  ]) {
    const st = l.station
    const floor = ground(spot.x, spot.z)
    builder.begin({ x: spot.x, y: floor, z: spot.z, ry })
    builder.solid(new THREE.BoxGeometry(st.width, STATION.footing, st.depth), colors.stone, { y: -STATION.footing / 2 })
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        builder.solid(new THREE.BoxGeometry(STATION.post, st.height, STATION.post), colors.liftSteel, {
          x: (sx * (st.width - STATION.post)) / 2,
          y: st.height / 2,
          z: (sz * (st.depth - STATION.post)) / 2,
        })
      }
    }
    builder.solid(new THREE.BoxGeometry(st.width, STATION.roof, st.depth), colors.liftChair, { y: st.height + STATION.roof / 2 })
    builder.solid(new THREE.BoxGeometry(st.width, STATION.snow, st.depth), styleConfig.snowColor, { y: st.height + STATION.roof + STATION.snow / 2 })
    builder.solid(new THREE.TorusGeometry(half, STATION.wheelTube, STATION.wheelSegments / 4, STATION.wheelSegments), colors.liftCable, {
      y: cableY - floor,
      rx: Math.PI / 2,
    })
    builder.solid(new THREE.BoxGeometry(STATION.machine, STATION.machine, STATION.machine), colors.liftSteel, { y: STATION.machine / 2 })
    builder.end()
    colliders.push({ type: 'box', x: spot.x, z: spot.z, halfWidth: st.width / 2, halfDepth: st.depth / 2, rotation: ry })
  }

  // 中間的支柱：從地面立到纜繩，上面一根橫桿架著兩條纜繩
  for (const f of l.towers) {
    const x = B.x + (T.x - B.x) * f
    const z = B.z + (T.z - B.z) * f
    const floor = ground(x, z)
    const cableY = yB + (yT - yB) * f
    const height = cableY - floor + TOWER.top
    builder.begin({ x, y: floor, z, ry })
    builder.solid(new THREE.CylinderGeometry(TOWER.radius, TOWER.radius, height, TOWER.sides), colors.liftSteel, { y: height / 2 })
    builder.solid(new THREE.BoxGeometry(l.gauge + TOWER.armOver * 2, TOWER.arm, TOWER.arm), colors.liftSteel, { y: cableY - floor + TOWER.arm / 2 })
    builder.end()
    colliders.push({ type: 'circle', x, z, r: TOWER.colliderRadius })
  }

  // 纜繩：上行、下行各一條直線
  for (const side of [-1, 1]) {
    const from = new THREE.Vector3(B.x + p.x * side * half, yB, B.z + p.z * side * half)
    const to = new THREE.Vector3(T.x + p.x * side * half, yT, T.z + p.z * side * half)
    addRod(builder, from, to, CABLE, colors.liftCable)
  }

  // 椅子繞的一圈：上行直線 → 山頂的半圈 → 下行直線 → 山腳的半圈
  const line = Math.hypot(run, yT - yB)
  const arc = Math.PI * half
  const length = line * 2 + arc * 2
  return {
    length,
    at(distance, out) {
      let d = ((distance % length) + length) % length
      if (d < line) {
        const t = d / line
        set(out, B.x + p.x * half + (T.x - B.x) * t, yB + (yT - yB) * t, B.z + p.z * half + (T.z - B.z) * t, u.x, u.z)
        return
      }
      d -= line
      if (d < arc) {
        const a = d / half
        const cos = Math.cos(a)
        const sin = Math.sin(a)
        set(out, T.x + (p.x * cos + u.x * sin) * half, yT, T.z + (p.z * cos + u.z * sin) * half, -p.x * sin + u.x * cos, -p.z * sin + u.z * cos)
        return
      }
      d -= arc
      if (d < line) {
        const t = d / line
        set(out, T.x - p.x * half + (B.x - T.x) * t, yT + (yB - yT) * t, T.z - p.z * half + (B.z - T.z) * t, -u.x, -u.z)
        return
      }
      const a = (d - line) / half
      const cos = Math.cos(a)
      const sin = Math.sin(a)
      set(out, B.x - (p.x * cos + u.x * sin) * half, yB, B.z - (p.z * cos + u.z * sin) * half, p.x * sin - u.x * cos, p.z * sin - u.z * cos)
    },
  }
}

function set(out, x, y, z, dx, dz) {
  out.x = x
  out.y = y
  out.z = z
  out.dx = dx
  out.dz = dz
}

// 滑雪道兩側每隔一段插一根標示桿（上半截有顏色，左右兩側輪流兩種顏色）
function addPisteMarkers(builder, piste, p, ground) {
  const count = Math.floor(piste.getLength() / p.markerSpacing) + 1
  const at = new THREE.Vector3()
  const tangent = new THREE.Vector3()
  const colors = styleConfig.outer.pisteMarkers
  for (let i = 0; i < count; i++) {
    const f = i / (count - 1)
    piste.getPointAt(f, at)
    piste.getTangentAt(f, tangent)
    for (const side of [-1, 1]) {
      const x = at.x - tangent.z * side * (p.width / 2)
      const z = at.z + tangent.x * side * (p.width / 2)
      const y = ground(x, z)
      const bandHeight = MARKER.height * MARKER.band
      builder.solid(new THREE.CylinderGeometry(MARKER.radius, MARKER.radius, MARKER.height - bandHeight, MARKER.sides), styleConfig.snowColor, {
        x,
        y: y + (MARKER.height - bandHeight) / 2,
        z,
      })
      builder.solid(new THREE.CylinderGeometry(MARKER.radius, MARKER.radius, bandHeight, MARKER.sides), colors[(i + (side > 0 ? 1 : 0)) % colors.length], {
        x,
        y: y + MARKER.height - bandHeight / 2,
        z,
      })
    }
  }
}

// 纜車的椅子（InstancedMesh）：原點在纜繩的夾子、面向 +Z；吊桿從夾子垂直往下接到椅背頂端，椅子往前伸出，有安全桿
function createChairs(l) {
  const c = styleConfig.outer
  const seatY = -l.hanger
  const rod = l.hanger - CHAIR.back
  const barY = seatY + CHAIR.barHeight
  const geometry = mergePainted([
    { geometry: new THREE.CylinderGeometry(CHAIR.rod, CHAIR.rod, rod, CABLE.sides), color: c.liftChair, at: { y: -rod / 2 } },
    { geometry: new THREE.BoxGeometry(CHAIR.width, CHAIR.seat, CHAIR.depth), color: c.liftSeat, at: { y: seatY, z: CHAIR.depth / 2 } },
    { geometry: new THREE.BoxGeometry(CHAIR.width, CHAIR.back, CHAIR.seat), color: c.liftSeat, at: { y: seatY + CHAIR.back / 2 } },
    { geometry: new THREE.BoxGeometry(CHAIR.width, CHAIR.bar, CHAIR.bar), color: c.liftChair, at: { y: barY, z: CHAIR.depth } },
    { geometry: new THREE.BoxGeometry(CHAIR.bar, CHAIR.bar, CHAIR.depth), color: c.liftChair, at: { x: -CHAIR.width / 2, y: barY, z: CHAIR.depth / 2 } },
    { geometry: new THREE.BoxGeometry(CHAIR.bar, CHAIR.bar, CHAIR.depth), color: c.liftChair, at: { x: CHAIR.width / 2, y: barY, z: CHAIR.depth / 2 } },
  ])
  const material = createMaterial({ vertexColors: true })
  const mesh = new THREE.InstancedMesh(geometry, material, l.chairs)
  mesh.castShadow = true
  return {
    mesh,
    dispose() {
      geometry.dispose()
      disposeMaterial(material)
    },
  }
}

// 滑雪的人：外套（每個人不同顏色，用 instanceColor）和其他部分（固定顏色）分成兩個 InstancedMesh
function createSkiers(count) {
  const c = styleConfig.outer.skier
  const { torso, arm, leg, ski, head, helmet, pole, segments: seg } = SKIER_PARTS
  const sides = [-1, 1]
  const jacket = mergePainted([
    { geometry: new THREE.CapsuleGeometry(torso.radius, torso.length, seg.cap, seg.sphere), at: { y: torso.y, z: torso.z } },
    ...sides.map((side) => ({
      geometry: new THREE.CapsuleGeometry(arm.radius, arm.length, seg.cap, seg.radial),
      at: { x: side * arm.x, y: arm.y, z: arm.z, rx: arm.tilt },
    })),
  ])
  const gear = mergePainted([
    ...sides.flatMap((side) => [
      { geometry: new THREE.BoxGeometry(ski.width, ski.thickness, ski.length), color: c.skis, at: { x: side * ski.x, y: ski.thickness / 2, z: ski.z } },
      {
        geometry: new THREE.CapsuleGeometry(leg.radius, leg.length, seg.cap, seg.radial),
        color: c.pants,
        at: { x: side * leg.x, y: leg.y, z: leg.z, rx: leg.tilt },
      },
      {
        geometry: new THREE.CylinderGeometry(pole.radius, pole.radius, pole.length, seg.pole),
        color: c.pants,
        at: { x: side * pole.x, y: pole.y, rx: pole.tilt },
      },
    ]),
    { geometry: new THREE.SphereGeometry(head.radius, seg.sphere, seg.radial), color: c.skin, at: { y: head.y, z: head.z } },
    {
      geometry: new THREE.SphereGeometry(helmet.radius, seg.sphere, seg.radial, 0, TAU, 0, Math.PI / 2), // 上半球
      color: c.helmet,
      at: { y: helmet.y, z: helmet.z },
    },
  ])
  const material = createMaterial({ vertexColors: true })
  const group = new THREE.Group()
  const meshes = [jacket, gear].map((geometry) => {
    const mesh = new THREE.InstancedMesh(geometry, material, count)
    mesh.castShadow = true
    group.add(mesh)
    return mesh
  })
  const tint = new THREE.Color()
  for (let i = 0; i < count; i++) meshes[0].setColorAt(i, tint.set(c.jacket[i % c.jacket.length]))
  return {
    object: group,
    setMatrixAt(i, matrix) {
      for (const mesh of meshes) mesh.setMatrixAt(i, matrix)
    },
    commit() {
      for (const mesh of meshes) mesh.instanceMatrix.needsUpdate = true
    },
    fitBounds(margin) {
      for (const mesh of meshes) fitMovingBounds(mesh, margin)
    },
    dispose() {
      jacket.dispose()
      gear.dispose()
      disposeMaterial(material)
    },
  }
}
