// 3D 世界：場景、鏡頭、光源、繪製迴圈
// 這裡是純 three.js，不 import Vue 或 Pinia；需要的 store 由 main.js 傳進來
import * as THREE from 'three'
import { cameraConfig } from '../config/camera.js'
import { lightConfig } from '../config/light.js'
import { renderConfig } from '../config/render.js'
import { styleConfig } from '../config/style.js'
import { worldConfig } from '../config/world.js'

/**
 * 建立 3D 世界
 * @param {object} options
 * @param {HTMLCanvasElement} options.canvas 畫在哪個 canvas
 * @param {{ world: object }} options.stores main.js 傳進來的 Pinia store
 */
export function createWorld({ canvas, stores }) {
  let renderer
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  } catch (error) {
    stores.world.failed = true // 讓介面顯示無法啟動的原因
    throw error
  }

  const scene = new THREE.Scene()
  scene.background = new THREE.Color()
  const camera = new THREE.PerspectiveCamera()

  // 環境光（天空＋地面反光）與太陽光
  const ambient = new THREE.HemisphereLight()
  const sun = new THREE.DirectionalLight()
  scene.add(ambient, sun)

  // 島的佔位：一塊有厚度的圓盤，階段 1 換成真正的地形
  const island = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshLambertMaterial())
  scene.add(island)

  // 依 config 套用所有數值；開發面板改了數值也會呼叫這裡
  function applyConfig() {
    scene.background.set(styleConfig.backgroundColor)

    const { position, target } = cameraConfig
    camera.fov = cameraConfig.fov
    camera.near = cameraConfig.near
    camera.far = cameraConfig.far
    camera.position.set(position.x, position.y, position.z)
    camera.lookAt(target.x, target.y, target.z)

    const { sunPosition } = lightConfig
    ambient.color.set(lightConfig.skyColor)
    ambient.groundColor.set(lightConfig.groundColor)
    ambient.intensity = lightConfig.ambientIntensity
    sun.color.set(lightConfig.sunColor)
    sun.intensity = lightConfig.sunIntensity
    sun.position.set(sunPosition.x, sunPosition.y, sunPosition.z)

    const { islandRadius, islandThickness, islandSegments } = worldConfig
    island.geometry.dispose()
    island.geometry = new THREE.CylinderGeometry(islandRadius, islandRadius, islandThickness, islandSegments)
    island.position.y = -islandThickness / 2 // 讓島的表面剛好在高度 0
    island.material.color.set(styleConfig.snowColor)

    resize()
  }

  // 依畫面大小調整解析度與鏡頭比例
  function resize() {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, renderConfig.maxPixelRatio))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }

  function render() {
    renderer.render(scene, camera)
  }

  applyConfig()
  window.addEventListener('resize', resize)
  renderer.setAnimationLoop(render)

  return { applyConfig }
}
