// 廣場與道路（spec 2.1）：中央廣場、3 圈環狀路、4 條放射路
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { styleConfig } from '../config/style.js'
import { worldConfig } from '../config/world.js'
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
    // 放射路：先在 XY 平面上沿 +Y（轉到地面後是北）放好，再依方位角旋轉
    const length = radialRoads.to - radialRoads.from
    for (const bearing of radialRoads.bearings) {
      const road = new THREE.PlaneGeometry(radialRoads.width, length)
      road.translate(0, radialRoads.from + length / 2, 0)
      road.rotateZ((-bearing / DEGREES_PER_TURN) * Math.PI * 2)
      parts.push(road)
    }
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
