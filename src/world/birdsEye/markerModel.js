// 鳥瞰時角色頭上發光的標記（spec 17.1）：金色的長菱形（下面的尖端指著角色）＋光暈
// 外觀模組：原點在菱形中心，大小 1 大約 1 公尺；位置、大小、浮動由 index.js 決定，之後可以整個換成模型
// 不做深度測試：被房子擋住也畫在最上面，從高空才找得到
import * as THREE from 'three'
import { styleConfig } from '../../config/style.js'
import { getHaloTexture } from '../nightGlow.js'
import { EFFECTS_LAYER, SELF_LIT } from '../postprocess/paperPost.js'

const GEM_RADIUS = 0.32 // 菱形的半徑（大小 1 時，公尺）
const GEM_STRETCH = 1.7 // 菱形上下拉長
const HALO_SIZE = 1.6 // 光暈直徑（大小 1 時，公尺）
const ON_TOP = 10 // 畫的順序：最後畫，蓋在所有東西上面

/** @returns {{ object: THREE.Object3D, update(elapsed: number, spin: number): void, dispose(): void }} */
export function createPlayerMarkerModel() {
  const colors = styleConfig.birdsEye
  const group = new THREE.Group()

  const gemGeometry = new THREE.OctahedronGeometry(GEM_RADIUS, 0).scale(1, GEM_STRETCH, 1)
  const gemMaterial = new THREE.MeshBasicMaterial({ ...SELF_LIT, color: colors.marker, depthTest: false, depthWrite: false })
  const gem = new THREE.Mesh(gemGeometry, gemMaterial)
  gem.renderOrder = ON_TOP

  const haloMaterial = new THREE.SpriteMaterial({
    map: getHaloTexture(),
    color: colors.markerHalo,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  })
  const halo = new THREE.Sprite(haloMaterial)
  halo.scale.setScalar(HALO_SIZE)
  halo.renderOrder = ON_TOP
  halo.layers.set(EFFECTS_LAYER) // 後製的墨線不描光暈
  group.add(halo, gem)

  return {
    object: group,
    /** 菱形繞著直立的軸轉（spin：每秒弧度） */
    update(elapsed, spin) {
      gem.rotation.y = elapsed * spin
    },
    dispose() {
      gemGeometry.dispose()
      gemMaterial.dispose()
      haloMaterial.dispose()
    },
  }
}
