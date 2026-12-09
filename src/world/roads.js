// 廣場與道路（spec 2.1）：中央廣場、3 圈環狀路、4 條放射路（蓋在路上的郵局、薑餅屋那段斷開）
// 外圈區域（階段 4）：從第 3 圈各接一條支路過去（地形在 ground.js 整平）
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { outerConfig } from '../config/outer.js'
import { styleConfig } from '../config/style.js'
import { worldConfig } from '../config/world.js'
import { outerSpurs, radialRoadBreaks } from './layout.js'
import { createMaterial } from './materials.js'

const DEGREES_PER_TURN = 360
const PLAZA_LIFT = 2 // 廣場比道路再高一點（倍數），重疊處不閃爍

export function createRoads() {
  const group = new THREE.Group()
  // polygonOffset：畫的時候往鏡頭拉近一點，避免和地面互相閃爍
  const flatOnGround = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }
  const roads = new THREE.Mesh(new THREE.BufferGeometry(), createMaterial(flatOnGround))
  const plaza = new THREE.Mesh(new THREE.BufferGeometry(), createMaterial(flatOnGround))
  roads.receiveShadow = true
  plaza.receiveShadow = true
  group.add(roads, plaza)

  function build() {
    const { ringRoads, ringRoadSegments, radialRoads, plazaRadius, plazaSegments, roadHeight } = worldConfig
    const parts = []
    for (const ring of ringRoads) {
      parts.push(new THREE.RingGeometry(ring.radius - ring.width / 2, ring.radius + ring.width / 2, ringRoadSegments, 1))
    }
    // 放射路：先在 XY 平面上沿 +Y（轉到地面後是北）放好，再依方位角旋轉；被建築擋住的那段跳過
    const straight = (bearing, width, start, end) => {
      const road = new THREE.PlaneGeometry(width, end - start)
      road.translate(0, (start + end) / 2, 0)
      road.rotateZ((-bearing / DEGREES_PER_TURN) * Math.PI * 2)
      parts.push(road)
    }
    const breaks = radialRoadBreaks()
    for (const bearing of radialRoads.bearings) {
      let start = radialRoads.from
      const cuts = breaks.filter((b) => b.bearing === bearing).sort((a, b) => a.from - b.from)
      for (const cut of [...cuts, { from: radialRoads.to, to: radialRoads.to }]) {
        const end = Math.min(cut.from, radialRoads.to)
        if (end > start) straight(bearing, radialRoads.width, start, end)
        start = Math.max(start, cut.to)
      }
    }
    for (const spur of outerSpurs()) straight(spur.bearing, outerConfig.spur.width, spur.from, spur.to)
    roads.geometry.dispose()
    roads.geometry = mergeGeometries(parts).rotateX(-Math.PI / 2)
    for (const part of parts) part.dispose()
    roads.position.y = roadHeight
    roads.material.color.set(styleConfig.roadColor)

    plaza.geometry.dispose()
    plaza.geometry = new THREE.CircleGeometry(plazaRadius, plazaSegments).rotateX(-Math.PI / 2)
    plaza.position.y = roadHeight * PLAZA_LIFT
    plaza.material.color.set(styleConfig.plazaColor)
  }

  return { object: group, build }
}
