// 島的地面與海（spec 2.1）：圓形的島，外圍一圈海，海的最外圈融進背景色
import * as THREE from 'three'
import { styleConfig } from '../config/style.js'
import { worldConfig } from '../config/world.js'
import { groundHeight } from './ground.js'
import { createMaterial } from './materials.js'
import { smoothstep } from './noise.js'

const SHORE_TINT_RANGE = 1.2 // 海面上方多高以內的雪染上濕雪色（公尺）

export function createIsland() {
  const group = new THREE.Group()

  const ground = new THREE.Mesh(new THREE.BufferGeometry(), createMaterial({ vertexColors: true }))
  ground.receiveShadow = true

  // 海：海的外緣用「距離中心多遠」加強霧的效果，讓海的盡頭融進背景色
  const seaUniforms = {
    edgeStart: { value: 0 },
    edgeEnd: { value: 1 },
  }
  const seaMaterial = createMaterial()
  seaMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, seaUniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vSeaRadius;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvSeaRadius = length((modelMatrix * vec4(transformed, 1.0)).xz);',
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float edgeStart;\nuniform float edgeEnd;\nvarying float vSeaRadius;')
      .replace(
        '#include <fog_fragment>',
        `#ifdef USE_FOG
          float fogFactor = max(smoothstep(fogNear, fogFar, vFogDepth), smoothstep(edgeStart, edgeEnd, vSeaRadius));
          gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);
        #endif`,
      )
  }
  const sea = new THREE.Mesh(new THREE.BufferGeometry(), seaMaterial)
  sea.receiveShadow = true

  group.add(ground, sea)

  function build() {
    ground.geometry.dispose()
    ground.geometry = buildGroundGeometry()

    const { islandRadius, beachWidth, seaRadius, seaEdgeFade, seaLevel, seaSegments } = worldConfig
    sea.geometry.dispose()
    sea.geometry = new THREE.RingGeometry(islandRadius - beachWidth, seaRadius, seaSegments, 1).rotateX(-Math.PI / 2)
    sea.position.y = seaLevel
    seaUniforms.edgeStart.value = seaRadius - seaEdgeFade
    seaUniforms.edgeEnd.value = seaRadius
  }

  /** 日夜漸變時更新海的顏色 */
  function setSeaColor(color) {
    seaMaterial.color.copy(color)
  }

  return { object: group, build, setSeaColor }
}

// 地面網格：中心一點＋一圈一圈往外，高度取自 groundHeight
function buildGroundGeometry() {
  const { islandRadius, underwaterReach, terrainRadialSegments, terrainAngularSegments, seaLevel } = worldConfig
  const outer = islandRadius + underwaterReach
  const rings = terrainRadialSegments
  const segments = terrainAngularSegments

  const positions = [0, groundHeight(0, 0), 0]
  for (let i = 1; i <= rings; i++) {
    const r = (outer * i) / rings
    for (let j = 0; j < segments; j++) {
      const a = (j / segments) * Math.PI * 2
      const x = r * Math.sin(a)
      const z = -r * Math.cos(a)
      positions.push(x, groundHeight(x, z), z)
    }
  }

  const indices = []
  // 中心的扇形
  for (let j = 0; j < segments; j++) {
    indices.push(0, 1 + ((j + 1) % segments), 1 + j)
  }
  // 外面一圈圈的四邊形
  for (let i = 1; i < rings; i++) {
    const inner = 1 + (i - 1) * segments
    const next = 1 + i * segments
    for (let j = 0; j < segments; j++) {
      const j2 = (j + 1) % segments
      indices.push(inner + j, inner + j2, next + j)
      indices.push(inner + j2, next + j2, next + j)
    }
  }

  // 頂點色：雪地，越接近海面越帶濕雪色
  const snow = new THREE.Color(styleConfig.snowColor)
  const shore = new THREE.Color(styleConfig.shoreColor)
  const c = new THREE.Color()
  const colors = new Float32Array(positions.length)
  for (let i = 0; i < positions.length; i += 3) {
    const y = positions[i + 1]
    c.copy(snow).lerp(shore, 1 - smoothstep(seaLevel, seaLevel + SHORE_TINT_RANGE, y))
    colors.set([c.r, c.g, c.b], i)
  }

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
