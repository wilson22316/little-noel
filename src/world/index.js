// 3D 世界：場景、鏡頭、繪製迴圈，把各部分組裝起來
// 這裡是純 three.js，不 import Vue 或 Pinia；需要的 store 由 main.js 傳進來
import * as THREE from 'three'
import { cameraConfig } from '../config/camera.js'
import { interiorConfig } from '../config/interiors.js'
import { movementConfig } from '../config/movement.js'
import { playerConfig } from '../config/player.js'
import { renderConfig } from '../config/render.js'
import { styleConfig } from '../config/style.js'
import { timeConfig } from '../config/time.js'
import { townConfig } from '../config/town.js'
import { worldConfig } from '../config/world.js'
import { getPlace } from '../data/places.js'
import { createCameraRig } from './cameraRig.js'
import { createCollisionWorld } from './collision.js'
import { createEntrances } from './entrances.js'
import { createForest } from './forest.js'
import { createInput } from './input.js'
import { createIsland } from './island.js'
import { spawnPoint } from './layout.js'
import { applySurfaceStyle } from './materials.js'
import { setNightAmount } from './nightGlow.js'
import { createPlayerController } from './player/playerController.js'
import { createPlayerModel } from './player/playerModel.js'
import { createPaperPost, EFFECTS_LAYER } from './postprocess/paperPost.js'
import { createRoads } from './roads.js'
import { createSky } from './sky.js'
import { createSnow } from './snow.js'
import { createStreetLights } from './streetLights.js'
import { createTimeOfDay } from './timeOfDay.js'
import { createZoneLoader } from './zoneLoader.js'

const DEGREES_PER_TURN = 360
const DEGREES_TO_RADIANS = Math.PI / 180
const RADIANS_TO_DEGREES = 180 / Math.PI

/**
 * 建立 3D 世界
 * @param {object} options
 * @param {HTMLCanvasElement} options.canvas 畫在哪個 canvas
 * @param {{ world: object, settings: object, player: object }} options.stores main.js 傳進來的 Pinia store
 */
export function createWorld({ canvas, stores }) {
  let renderer
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  } catch (error) {
    stores.world.failed = true // 讓介面顯示無法啟動的原因
    throw error
  }
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap

  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera()
  camera.layers.enable(EFFECTS_LAYER) // 天空、光暈、雪也要畫
  const timer = new THREE.Timer()
  const post = createPaperPost(renderer)

  // 地形、海、道路、樹林、天空
  const sky = createSky()
  const island = createIsland()
  const roads = createRoads()
  const forest = createForest()
  const streetLights = createStreetLights()
  const snow = createSnow()
  scene.add(sky.object, island.object, roads.object, forest.object, streetLights.object, snow.object)
  const time = createTimeOfDay({ scene, renderer, sky, island })
  time.onChange(setNightAmount) // 窗戶、路燈、燈串跟著日夜變亮變暗

  // 碰撞：樹林的每棵樹
  const collision = createCollisionWorld()
  let forestColliders = []
  function rebuildTerrain() {
    island.build()
    roads.build()
    forest.build()
    for (const c of forestColliders) collision.remove(c)
    forestColliders = forest.colliders.map((c) => ({ type: 'circle', ...c }))
    for (const c of forestColliders) collision.add(c)
  }

  // 小鎮：路燈一直都在；聖誕樹、商店、住宅等區域靠近才載入；可以進去的建築靠近門口才載入室內
  const entrances = createEntrances({ scene, collision })
  const zones = createZoneLoader({ scene, collision, entrances })
  let streetLightColliders = []
  function rebuildTown() {
    streetLights.build()
    for (const c of streetLightColliders) collision.remove(c)
    streetLightColliders = streetLights.colliders
    for (const c of streetLightColliders) collision.add(c)
    zones.rebuild()
  }

  // 玩家：外觀（可替換）＋移動（不依賴外觀）＋鏡頭
  let playerModel = createPlayerModel(stores.settings.outfit)
  let appliedOutfit = stores.settings.outfit
  scene.add(playerModel.object)
  function rebuildPlayerModel() {
    scene.remove(playerModel.object)
    playerModel.dispose()
    appliedOutfit = stores.settings.outfit
    playerModel = createPlayerModel(appliedOutfit)
    scene.add(playerModel.object)
  }
  const player = createPlayerController({ collision })
  const cameraRig = createCameraRig(camera)
  const input = createInput({ canvas, onToggleView: () => stores.player.toggleView() })

  /** 把玩家放到某個地點的落點 */
  function placePlayerAt(placeId) {
    const spawn = spawnPoint(getPlace(placeId))
    const heading = spawn.heading * DEGREES_TO_RADIANS
    player.placeAt(spawn.x, spawn.z, heading)
    cameraRig.yaw = heading
  }

  // 傳送（spec 5）：淡出 → 移到落點、等附近的區域載入 → 淡入
  // 黑幕由介面畫：這裡每格更新 stores.world.fade（0 = 看得到、1 = 全黑）
  let teleporting = false
  let fadeTarget = 0
  let onFaded = null
  function fadeTo(value) {
    fadeTarget = value
    if (stores.world.fade === value) return Promise.resolve()
    return new Promise((resolve) => (onFaded = resolve))
  }
  function updateFade(dt) {
    const fade = stores.world.fade
    if (fade === fadeTarget) return
    const step = dt / worldConfig.teleport.fadeSeconds
    stores.world.fade = fadeTarget > fade ? Math.min(fadeTarget, fade + step) : Math.max(fadeTarget, fade - step)
    if (stores.world.fade === fadeTarget) onFaded()
  }
  async function teleportTo(placeId) {
    teleporting = true
    await fadeTo(1)
    placePlayerAt(placeId)
    await zones.loadNear(player.position.x, player.position.z) // 載入失敗時區域那邊會記錄錯誤，這裡照樣淡入
    await fadeTo(0)
    teleporting = false
  }

  // 每一部分依賴哪些 config：開發面板改了某個 config，只重新套用用到它的部分
  const parts = [
    { configs: [worldConfig, styleConfig], apply: rebuildTerrain },
    { configs: [townConfig, worldConfig, styleConfig, interiorConfig], apply: rebuildTown },
    { configs: [styleConfig], apply: () => (sky.applyStyle(), applySurfaceStyle()) },
    { configs: [timeConfig], apply: () => time.apply() },
    { configs: [cameraConfig], apply: applyCamera },
    { configs: [playerConfig], apply: rebuildPlayerModel },
    { configs: [worldConfig, styleConfig], apply: snow.build },
    { configs: [renderConfig], apply: applyQuality }, // 要在雪之後：雪量看畫質
  ]

  /** 套用 config；changed 是改了的那個 config，沒給就全部重新套用 */
  function applyConfig(changed) {
    for (const part of parts) {
      if (!changed || part.configs.includes(changed)) part.apply()
    }
  }

  // 視角：直向畫面（手機）時加大垂直視角，讓水平視角不小於 minHorizontalFov
  function applyCamera() {
    const halfHorizontal = (cameraConfig.minHorizontalFov / 2) * DEGREES_TO_RADIANS
    const fovForWidth = 2 * Math.atan(Math.tan(halfHorizontal) / camera.aspect) * RADIANS_TO_DEGREES
    camera.fov = Math.max(cameraConfig.fov, fovForWidth)
    camera.near = cameraConfig.near
    camera.far = cameraConfig.far
    camera.updateProjectionMatrix()
  }

  // 依畫面大小與畫質調整解析度與鏡頭比例
  function resize() {
    const width = canvas.clientWidth
    const height = canvas.clientHeight
    const quality = renderConfig.quality[stores.settings.quality]
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality.pixelRatio, renderConfig.maxPixelRatio))
    renderer.setSize(width, height, false)
    post.setSize()
    camera.aspect = width / height
    applyCamera()
  }

  // 畫質（spec 14）：解析度、陰影、後製（反鋸齒）、雪量
  function applyQuality() {
    const quality = renderConfig.quality[stores.settings.quality]
    resize()
    post.setSamples(quality.msaa)
    snow.setAmount(quality.snow)

    // 陰影：只算玩家周圍一塊範圍（太陽光跟著玩家移動）
    const shadow = renderConfig.shadow
    const sun = time.sun
    sun.castShadow = quality.shadows
    if (sun.shadow.mapSize.x !== shadow.mapSize) {
      sun.shadow.mapSize.set(shadow.mapSize, shadow.mapSize)
      sun.shadow.map?.dispose()
      sun.shadow.map = null // 下一格用新的大小重建
    }
    const shadowCamera = sun.shadow.camera
    shadowCamera.left = shadowCamera.bottom = -shadow.range
    shadowCamera.right = shadowCamera.top = shadow.range
    shadowCamera.far = shadow.depth
    shadowCamera.updateProjectionMatrix()
    sun.shadow.bias = shadow.bias
    sun.shadow.normalBias = shadow.normalBias
  }

  // 設定與 UI 的操作（store）有變就套用
  let appliedQuality = stores.settings.quality
  function syncStores() {
    time.setTime(stores.settings.timeOfDay)
    if (stores.settings.quality !== appliedQuality) {
      appliedQuality = stores.settings.quality
      applyQuality()
    }
    if (stores.settings.outfit !== appliedOutfit) rebuildPlayerModel() // 換裝
    cameraRig.setView(stores.player.view)
    const target = stores.player.teleportTarget
    if (target) {
      stores.player.teleportTarget = null
      if (!teleporting) teleportTo(target) // 傳送中又點了別的地點：忽略
    }
  }

  // 這一格畫面想走的方向：手機搖桿優先，沒推就看鍵盤；換成世界座標（以鏡頭方向為前）
  function readMovement() {
    const stick = stores.player.stick
    const stickAmount = Math.min(1, Math.hypot(stick.x, stick.y))
    let source = 'keys'
    let local = input.keyboardVector()
    if (stickAmount > movementConfig.stickDeadZone) {
      source = 'stick'
      local = { x: stick.x / stickAmount, y: stick.y / stickAmount }
    }
    if (local.x === 0 && local.y === 0) return { direction: null, source, amount: 0 }
    const yaw = cameraRig.yaw
    // 前 = (sin yaw, -cos yaw)、右 = (cos yaw, sin yaw)
    const x = Math.sin(yaw) * local.y + Math.cos(yaw) * local.x
    const z = -Math.cos(yaw) * local.y + Math.sin(yaw) * local.x
    const length = Math.hypot(x, z)
    return { direction: { x: x / length, z: z / length }, source, amount: stickAmount }
  }

  let indoors = null // 玩家在哪個地點的屋裡（places.js 的 id），屋外是 null
  function updatePlayer(dt, elapsed) {
    const look = input.takeLook()
    cameraRig.rotate(look.dx, look.dy)
    const zoom = input.takeZoom()
    cameraRig.zoom(zoom.notches, zoom.scale)

    const move = readMovement()
    player.update(dt, { ...move, autoRun: stores.settings.autoRun, indoors: indoors !== null })
    if (cameraRig.view === 'first') player.heading = cameraRig.yaw // 第一人稱：身體面向視線

    // 進出室內（spec 7）：外殼和室內的顯示、燈光、下雪
    const place = entrances.update(player.position, dt, elapsed, { firstPerson: cameraRig.view === 'first' })
    if (place !== indoors) {
      indoors = place
      stores.world.indoors = place
      time.setIndoor(place !== null)
      snow.object.visible = place === null
    }

    playerModel.object.position.copy(player.position)
    playerModel.object.rotation.y = Math.PI - player.heading // 外觀面向 +Z，換成方位角
    playerModel.update(dt, { speed: player.speed, runAmount: player.runAmount })

    // 第三人稱：往前走時鏡頭慢慢轉到角色後方（拖曳中、橫走、往回走時不轉）
    const forwardness = Math.max(0, Math.cos(player.heading - cameraRig.yaw))
    const followAmount = input.dragging ? 0 : Math.min(1, player.speed / movementConfig.walkSpeed) * forwardness
    cameraRig.update(dt, player, { followAmount, limit: entrances.limitCamera })
    // 第一人稱不畫自己；第三人稱的鏡頭被牆擋到太靠近角色時也不畫
    playerModel.object.visible = cameraRig.view === 'third' && cameraRig.distance > cameraConfig.thirdPerson.hidePlayerWithin

    // 寫回 store 給 UI（地圖）用
    stores.player.x = player.position.x
    stores.player.z = player.position.z
    stores.player.heading = (((player.heading * RADIANS_TO_DEGREES) % DEGREES_PER_TURN) + DEGREES_PER_TURN) % DEGREES_PER_TURN
  }

  function render(timestamp) {
    timer.update(timestamp)
    // 時間只往前算：一格最多 maxFrameTime 秒，時間倒退（例如時間戳記不連續）時當作 0
    const dt = Math.max(0, Math.min(timer.getDelta(), movementConfig.maxFrameTime))
    syncStores()
    updatePlayer(dt, timer.getElapsed())
    zones.update(player.position, dt, timer.getElapsed())
    updateFade(dt)
    time.update(dt)
    time.followTarget(player.position)
    sky.follow(camera)
    snow.update(dt, camera, renderer)
    const quality = renderConfig.quality[stores.settings.quality]
    if (quality.post) post.render(scene, camera, { normals: quality.normals })
    else renderer.render(scene, camera)
  }

  applyConfig()
  time.setTime(stores.settings.timeOfDay, true)
  placePlayerAt(worldConfig.spawn.place)
  window.addEventListener('resize', resize)
  renderer.setAnimationLoop(render)

  return {
    applyConfig,
    // 開發時除錯用（main.js 只在開發模式掛到 window）
    // render(timestamp)：手動推進一格畫面（瀏覽器在背景、畫面迴圈停住時測試用）
    debug: { renderer, scene, camera, time, forest, zones, entrances, snow, post, player, cameraRig, placePlayerAt, render },
  }
}
