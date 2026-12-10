// 點住宅區的房子（roadmap 階段 7、spec 18.5）：窗戶的燈閃兩下、煙囪冒出一團煙
// 同一時間只有一棟在反應：點別棟就整個搬過去重來；沒在反應時整個隱藏（不佔 draw call）
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { rideConfig } from '../../config/rides.js'
import { styleConfig } from '../../config/style.js'
import { brownstoneLayout, brownstoneWindows } from '../buildings/brownstone.js'
import { brownstoneChimney } from '../layout.js'
import { EFFECTS_LAYER } from '../postprocess/paperPost.js'

const FLASH_LIFT = 0.05 // 閃燈的光浮在玻璃前面一點點（玻璃本身浮 0.02）
const PUFF_DETAIL = 1 // 煙的球有多圓
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5)) // 每顆煙飄的方向錯開

export function createHouseReaction() {
  const c = rideConfig.clicks.house
  const colors = styleConfig.town
  const object = new THREE.Group()
  object.visible = false

  // 窗戶：每扇一片發光的方塊，合併成一個網格；疊加發光、後製不描墨線
  const panes = brownstoneWindows().map((w) => new THREE.PlaneGeometry(w.width, w.height).translate(w.x, w.y, w.z + FLASH_LIFT))
  const flashGeometry = mergeGeometries(panes)
  for (const pane of panes) pane.dispose()
  const flashMaterial = new THREE.MeshBasicMaterial({
    color: colors.windowFlash,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  })
  const flash = new THREE.Mesh(flashGeometry, flashMaterial)
  flash.layers.set(EFFECTS_LAYER)
  object.add(flash)

  // 煙：幾顆球從煙囪口往上飄、變大、變淡（每顆自己的材質才能各自變淡）
  const chimney = brownstoneChimney()
  const top = brownstoneLayout().chimneyTop
  const puffGeometry = new THREE.IcosahedronGeometry(1, PUFF_DETAIL)
  const puffs = []
  for (let i = 0; i < c.puffs; i++) {
    const material = new THREE.MeshBasicMaterial({ color: colors.chimneySmoke, transparent: true, opacity: 0, depthWrite: false })
    const mesh = new THREE.Mesh(puffGeometry, material)
    mesh.layers.set(EFFECTS_LAYER)
    object.add(mesh)
    puffs.push({ mesh, material, angle: i * GOLDEN_ANGLE })
  }
  const life = c.smokeSeconds * c.puffLife // 一顆煙飄多久
  const stagger = c.puffs > 1 ? (c.smokeSeconds - life) / (c.puffs - 1) : 0 // 一顆接一顆冒出來
  let time = -1 // 反應開始後幾秒；沒在反應是 -1

  return {
    object,
    /** 讓一棟房子反應（at：房子的位置與面向 { x, z, ry }，同 layout.js 的 brownstoneRow） */
    play(at) {
      object.position.set(at.x, 0, at.z)
      object.rotation.y = at.ry ?? 0
      object.visible = true
      time = 0
    },
    update(dt) {
      if (time < 0) return
      time += dt
      const f = Math.min(time / c.flashSeconds, 1)
      flashMaterial.opacity = c.flashOpacity * Math.sin(Math.PI * c.flashes * f) ** 2 // 一下一下亮起來再暗掉
      for (const [i, puff] of puffs.entries()) {
        const p = (time - i * stagger) / life
        puff.mesh.visible = p > 0 && p < 1
        if (!puff.mesh.visible) continue
        const out = c.spread * p
        puff.mesh.position.set(chimney.x + Math.sin(puff.angle) * out, top + c.rise * p, chimney.z + Math.cos(puff.angle) * out)
        puff.mesh.scale.setScalar(THREE.MathUtils.lerp(c.puffSize.from, c.puffSize.to, p))
        puff.material.opacity = c.smokeOpacity * (1 - p)
      }
      if (time >= Math.max(c.flashSeconds, c.smokeSeconds)) {
        time = -1
        object.visible = false
      }
    },
    dispose() {
      flashGeometry.dispose()
      flashMaterial.dispose()
      puffGeometry.dispose()
      for (const puff of puffs) puff.material.dispose()
    },
  }
}
