// 彩紙與雪花（傳送動畫，spec 5）：玩家跳出禮物袋時從袋口噴出來
// 一個 InstancedMesh 的小紙片，各自有顏色、速度、翻轉；受重力和空氣阻力影響，落到地上就停住，時間到了縮小消失
import * as THREE from 'three'
import { teleportConfig } from '../../config/teleport.js'
import { createMaterial, disposeMaterial } from '../materials.js'

/**
 * @param {object} [options]
 * @param {string[]} [options.colors] 紙片的顏色（預設是傳送的彩紙；階段 5 從煙囪進屋時是煤灰）
 */
export function createConfetti({ colors } = {}) {
  const c = teleportConfig.confetti
  const pieceColors = colors ?? c.colors
  const geometry = new THREE.PlaneGeometry(c.size.width, c.size.height)
  const material = createMaterial({ side: THREE.DoubleSide })
  const mesh = new THREE.InstancedMesh(geometry, material, c.count)
  mesh.frustumCulled = false // 紙片會飛離原點，包圍球算不準
  mesh.visible = false

  const color = new THREE.Color()
  const snowCount = Math.round(c.count * c.snowShare)
  const pieces = Array.from({ length: c.count }, (_, i) => {
    color.set(i < snowCount ? c.snowColor : pieceColors[i % pieceColors.length])
    mesh.setColorAt(i, color)
    return { position: new THREE.Vector3(), velocity: new THREE.Vector3(), axis: new THREE.Vector3(), angle: 0 }
  })

  const quaternion = new THREE.Quaternion()
  const scale = new THREE.Vector3()
  const matrix = new THREE.Matrix4()
  let age = 0
  let floor = 0

  /** 從 origin 噴出來；ground 是地面高度（紙片落到這裡就停住） */
  function burst(origin, ground) {
    age = 0
    floor = ground
    for (const p of pieces) {
      const around = Math.random() * Math.PI * 2
      const side = Math.random() * c.spread
      const speed = c.speed * (1 - Math.random() * c.speedVariation)
      p.position.copy(origin)
      p.velocity.set(Math.cos(around) * side, 1, Math.sin(around) * side).normalize().multiplyScalar(speed)
      p.axis.randomDirection()
      p.angle = Math.random() * Math.PI * 2
    }
    mesh.visible = true
    update(0)
  }

  /** 每格；回傳還有沒有紙片在畫面上 */
  function update(dt) {
    if (!mesh.visible) return false
    age += dt
    if (age >= c.life) {
      mesh.visible = false
      return false
    }
    const drag = Math.exp(-c.drag * dt)
    const shrinkFrom = c.life * (1 - c.shrink)
    scale.setScalar(age > shrinkFrom ? (c.life - age) / (c.life - shrinkFrom) : 1)
    pieces.forEach((p, i) => {
      if (p.position.y > floor) {
        p.velocity.y -= c.gravity * dt
        p.velocity.multiplyScalar(drag)
        p.position.addScaledVector(p.velocity, dt)
        p.angle += c.spin * dt
        if (p.position.y < floor) p.position.y = floor // 落地停住
      }
      quaternion.setFromAxisAngle(p.axis, p.angle)
      mesh.setMatrixAt(i, matrix.compose(p.position, quaternion, scale))
    })
    mesh.instanceMatrix.needsUpdate = true
    return true
  }

  return {
    object: mesh,
    burst,
    update,
    dispose() {
      geometry.dispose()
      disposeMaterial(material)
      mesh.dispose()
    },
  }
}
