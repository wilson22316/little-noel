// 路燈（spec 9：夜晚路燈亮起）：沿 4 條放射路兩側，加上第 1 圈的路口兩側
// 整個市區都有，所以不懶載入；全部合併成幾個網格
import * as THREE from 'three'
import { styleConfig } from '../config/style.js'
import { townConfig } from '../config/town.js'
import { worldConfig } from '../config/world.js'
import { createBuilder } from './buildings/kit.js'
import { polarToXZ, radialRoadBreaks } from './layout.js'

const DEGREES_PER_QUARTER = 90
const POST_SIDES = 8
const POST_TOP_RADIUS = 0.09
const POST_BOTTOM_RADIUS = 0.12
const BASE = { top: 0.22, bottom: 0.26, height: 0.5 } // 燈桿底座
const GLOBE = { radius: 0.32, widthSegments: 12, heightSegments: 8, lift: 0.25 } // 燈罩（lift：在燈桿頂端上方多高）
const CAP = { radius: 0.4, height: 0.35 } // 燈罩上的小屋頂
const CAP_SNOW = { radius: 0.3, height: 0.2, lift: 0.02 } // 小屋頂上的積雪（頂端比小屋頂高 lift）

export function createStreetLights() {
  const group = new THREE.Group()
  let built = null
  let colliders = []

  function build() {
    if (built) {
      group.remove(built.object)
      built.dispose()
    }
    const spots = lampSpots()
    const builder = createBuilder()
    for (const spot of spots) {
      builder.begin(spot)
      addLamp(builder)
      builder.end()
    }
    built = builder.build()
    group.add(built.object)
    colliders = spots.map((spot) => ({ type: 'circle', x: spot.x, z: spot.z, r: townConfig.streetLights.colliderRadius }))
  }

  return {
    object: group,
    build,
    /** 每盞路燈的碰撞圓 */
    get colliders() {
      return colliders
    },
  }
}

/** 一盞路燈：底座、燈桿、會亮的燈罩、小屋頂和積雪、光暈（外圈區域也用，原點在燈桿底部） */
export function addLamp(builder) {
  const l = townConfig.streetLights
  const colors = styleConfig.town
  builder.solid(new THREE.CylinderGeometry(BASE.top, BASE.bottom, BASE.height, POST_SIDES), colors.iron, { y: BASE.height / 2 })
  builder.solid(new THREE.CylinderGeometry(POST_TOP_RADIUS, POST_BOTTOM_RADIUS, l.height, POST_SIDES), colors.iron, { y: l.height / 2 })
  const globeY = l.height + GLOBE.lift
  builder.lamp(new THREE.SphereGeometry(GLOBE.radius, GLOBE.widthSegments, GLOBE.heightSegments), { y: globeY })
  builder.solid(new THREE.ConeGeometry(CAP.radius, CAP.height, POST_SIDES), colors.iron, {
    y: globeY + GLOBE.radius + CAP.height / 2,
  })
  builder.solid(new THREE.ConeGeometry(CAP_SNOW.radius, CAP_SNOW.height, POST_SIDES), styleConfig.snowColor, {
    y: globeY + GLOBE.radius + CAP.height + CAP_SNOW.lift - CAP_SNOW.height / 2,
  })
  builder.halo(0, globeY, 0, l.halo)
}

// 路燈的位置 { x, z }：放射路兩側每隔一段放一盞（避開環狀路的路口），第 1 圈在放射路兩側
function lampSpots() {
  const l = townConfig.streetLights
  const { radialRoads, ringRoads } = worldConfig
  const spots = []
  const sideOffset = radialRoads.width / 2 + l.roadOffset
  const breaks = radialRoadBreaks()
  for (const bearing of radialRoads.bearings) {
    const right = polarToXZ(sideOffset, bearing + DEGREES_PER_QUARTER) // 往路的右側
    for (let r = l.radialFrom; r <= l.radialTo; r += l.radialSpacing) {
      if (ringRoads.some((ring) => Math.abs(r - ring.radius) < ring.width / 2 + l.ringClearance)) continue
      if (breaks.some((b) => b.bearing === bearing && r > b.from - l.buildingClearance && r < b.to + l.buildingClearance)) continue
      const center = polarToXZ(r, bearing)
      for (const side of [-1, 1]) spots.push({ x: center.x + side * right.x, z: center.z + side * right.z })
    }
  }
  const plazaRing = ringRoads[0]
  const plazaRadius = plazaRing.radius + plazaRing.width / 2 + l.roadOffset
  for (const bearing of radialRoads.bearings) {
    for (const side of [-1, 1]) spots.push(polarToXZ(plazaRadius, bearing + side * l.plazaRingOffset))
  }
  return spots
}
