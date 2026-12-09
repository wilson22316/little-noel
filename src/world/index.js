// 3D 世界：場景、鏡頭、繪製迴圈，把各部分組裝起來
// 這裡是純 three.js，不 import Vue 或 Pinia；需要的 store 由 main.js 傳進來
import * as THREE from 'three'
import { cameraConfig } from '../config/camera.js'
import { activityConfig } from '../config/activities.js'
import { characterConfig } from '../config/characters.js'
import { interiorConfig } from '../config/interiors.js'
import { movementConfig } from '../config/movement.js'
import { outerConfig } from '../config/outer.js'
import { playerConfig } from '../config/player.js'
import { renderConfig } from '../config/render.js'
import { styleConfig } from '../config/style.js'
import { teleportConfig } from '../config/teleport.js'
import { timeConfig } from '../config/time.js'
import { townConfig } from '../config/town.js'
import { vehicleConfig } from '../config/vehicles.js'
import { worldConfig } from '../config/world.js'
import { getPlace } from '../data/places.js'
import { createActivities, createActivityContext } from './activities/activities.js'
import { createCameraRig } from './cameraRig.js'
import { createCollisionWorld } from './collision.js'
import { createEntrances } from './entrances.js'
import { createForest } from './forest.js'
import { refreshGround } from './ground.js'
import { createInput } from './input.js'
import { createInteractions } from './interactions.js'
import { createIsland } from './island.js'
import { spawnPoint } from './layout.js'
import { applySurfaceStyle } from './materials.js'
import { setNightAmount } from './nightGlow.js'
import { angleDifference, createPlayerController } from './player/playerController.js'
import { createPlayerModel } from './player/playerModel.js'
import { createPaperPost, EFFECTS_LAYER } from './postprocess/paperPost.js'
import { createRoads } from './roads.js'
import { createSky } from './sky.js'
import { createSnow } from './snow.js'
import { createStreetLights } from './streetLights.js'
import { createTimeOfDay } from './timeOfDay.js'
import { createVehicles } from './vehicles/vehicles.js'
import { createZoneLoader } from './zoneLoader.js'

const DEGREES_PER_TURN = 360
const DEGREES_TO_RADIANS = Math.PI / 180
const RADIANS_TO_DEGREES = 180 / Math.PI
const NO_MOVE = { direction: null, source: 'keys', amount: 0 }
const NO_DRIVE = { throttle: 0, steer: 0 }

/**
 * 建立 3D 世界
 * @param {object} options
 * @param {HTMLCanvasElement} options.canvas 畫在哪個 canvas
 * @param {{ world: object, settings: object, player: object, activities: object }} options.stores main.js 傳進來的 Pinia store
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
    refreshGround() // 外圈區域的空地、雪山、湖跟著設定重算
    island.build()
    forest.build()
    for (const c of forestColliders) collision.remove(c)
    forestColliders = forest.colliders.map((c) => ({ type: 'circle', ...c }))
    for (const c of forestColliders) collision.add(c)
  }

  // 互動提示（spec 4.6）：上車、下車，階段 5 的互動（spec 16：室內的寵物、吊飾、寫信…，雪橇在煙囪上方丟禮物）
  const interactions = createInteractions({ store: stores.world })
  const activityContext = createActivityContext(stores)

  // 小鎮：路燈一直都在；聖誕樹、商店、住宅等區域靠近才載入；可以進去的建築靠近門口才載入室內
  const entrances = createEntrances({ scene, collision, interactions, context: activityContext })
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
    playerModel.object.removeFromParent() // 騎乘中是交通工具的子物件
    playerModel.dispose()
    appliedOutfit = stores.settings.outfit
    playerModel = createPlayerModel(appliedOutfit)
    scene.add(playerModel.object)
  }
  const player = createPlayerController({ collision })
  const cameraRig = createCameraRig(camera)
  let interactPending = false // 按了 E：下一格畫面再做（和互動按鈕一樣在 updatePlayer 處理）
  const input = createInput({ canvas, onToggleView: () => stores.player.toggleView(), onInteract: () => (interactPending = true) })

  // 交通工具（spec 4.5）：外觀靠近才載入；駕駛中玩家的位置跟著交通工具
  const vehicles = createVehicles({
    scene,
    collision,
    entrances,
    interactions,
    heightAt: player.heightAt,
    loadNear: (x, z) => zones.loadNear(x, z),
  })
  let vehicleHeading = null // 上一格交通工具的方向（鏡頭跟著轉）
  // 互動與遊戲化（roadmap 階段 5、spec 16）：拿著的東西、送禮物
  const activities = createActivities({ scene, context: activityContext, player, enterChimney: () => enterChimney() })

  /**
   * 把玩家放到某個地點的落點：可以進去的建築（入口已經載入）落在大門正前方、面向大門，其他照 spawnPoint
   * @returns {{ x: number, y: number, z: number, heading: number }} 落點（heading 是方位角，弧度）
   */
  function placePlayerAt(placeId) {
    const spawn = spawnPoint(getPlace(placeId))
    const spot = entrances.doorFront(placeId, worldConfig.spawn.doorInset) ?? {
      x: spawn.x,
      z: spawn.z,
      heading: spawn.heading * DEGREES_TO_RADIANS,
    }
    player.placeAt(spot.x, spot.z, spot.heading)
    cameraRig.yaw = spot.heading
    return { ...spot, y: player.position.y }
  }

  /** 先等落點附近的區域載入（才知道大門在哪、畫面也不會少東西），再放玩家 */
  async function arriveAt(placeId) {
    const spawn = spawnPoint(getPlace(placeId))
    await zones.loadNear(spawn.x, spawn.z) // 載入失敗時區域那邊會記錄錯誤，這裡照樣繼續
    return placePlayerAt(placeId)
  }

  // 黑幕由介面畫：這裡每格更新 stores.world.fade（0 = 看得到、1 = 全黑）
  stores.world.fade = 1 // 一開始全黑，等起點附近載入完才淡入
  let fadeTarget = 1
  let onFaded = null
  function fadeTo(value) {
    fadeTarget = value
    if (stores.world.fade === value) return Promise.resolve()
    return new Promise((resolve) => (onFaded = resolve))
  }
  function updateFade(dt) {
    const fade = stores.world.fade
    if (fade === fadeTarget) return
    const step = dt / teleportConfig.fadeSeconds
    stores.world.fade = fadeTarget > fade ? Math.min(fadeTarget, fade + step) : Math.max(fadeTarget, fade - step)
    if (stores.world.fade === fadeTarget) onFaded()
  }

  // 傳送動畫（第一次用到才載入，進到世界後先在背景載好）
  let arrival = null
  let arrivalLoading = null
  function loadArrival() {
    arrivalLoading ??= import('./teleport/arrival.js')
      .then((module) => (arrival = module.createArrival({ scene, camera, heightAt: player.heightAt })))
      .catch((error) => {
        arrivalLoading = null // 下次傳送再試
        throw error
      })
    return arrivalLoading
  }

  // 路人（roadmap 階段 3）：動態載入，一開始的淡入前載好；人數看畫質，開發面板改了角色設定就重建
  let townsfolkModule = null
  let townsfolk = null
  function buildTownsfolk() {
    if (!townsfolkModule) return
    if (townsfolk) {
      scene.remove(townsfolk.object)
      townsfolk.dispose()
    }
    townsfolk = townsfolkModule.createTownsfolk({ heightAt: player.heightAt, collision })
    townsfolk.setCount(characterConfig.townsfolk.count[stores.settings.quality])
    scene.add(townsfolk.object)
  }
  function loadTownsfolk() {
    return import('./npc/townsfolk.js').then((module) => {
      townsfolkModule = module
      buildTownsfolk()
    })
  }

  // 傳送（spec 5）：淡出 → 等落點附近的區域載入、放玩家 → 淡入，同時播傳送動畫（跳過：只有淡出淡入）
  // 傳送途中又選了別的地點：改去新的地點（淡出、載入時直接換目的地；動畫播到一半就中止，重新淡出）
  let teleporting = true // 一開始的淡入也算：這時選的地點等淡入後再去
  let queued = null
  async function teleportTo(placeId) {
    teleporting = true
    let target = placeId
    while (target) {
      queued = null
      const mode = stores.settings.teleportAnimation
      const ready = mode === 'skip' ? null : loadArrival().catch((error) => console.error('傳送動畫載入失敗：', error))
      await fadeTo(1)
      vehicles.reset() // 傳送時自動下車，交通工具回到停放處
      const spot = await arriveAt(target)
      target = queued
      if (target) continue
      await ready
      target = queued // 等傳送動畫載入時又選了別的地點
      if (target) continue
      const show = ready && arrival ? arrival.start({ mode, firstPerson: cameraRig.view === 'first', spot }) : null
      await fadeTo(0)
      await show
      target = queued
    }
    teleporting = false
  }

  // 從自己家的煙囪進屋（送禮物，spec 16）：淡出 → 下雪橇（回到停放處）→ 等家裡載入 → 站到火爐前面 → 淡入
  // 和傳送共用 teleporting：途中選了地點，進屋之後再去
  async function enterChimney() {
    if (teleporting) return
    teleporting = true
    await fadeTo(1)
    vehicles.reset()
    const home = spawnPoint(getPlace('home'))
    await zones.loadNear(home.x, home.z)
    const spot = await entrances.interiorSpot('home', 'hearth').catch((error) => {
      console.error('自己的家載入失敗：', error)
      return null
    })
    if (spot) {
      player.placeAt(spot.x, spot.z, spot.heading)
      // 第三人稱：鏡頭在屋裡看向火爐，看得到玩家從火爐出來（鏡頭在玩家背後會擠在火爐前）；第一人稱看向屋內
      cameraRig.yaw = cameraRig.view === 'first' ? spot.heading : spot.heading + Math.PI
      activities.arrivedByChimney()
    } else {
      placePlayerAt('home') // 載入失敗：站在大門前面
    }
    await fadeTo(0)
    teleporting = false
    if (queued) teleportTo(queued)
  }

  // 一開始：等起點附近的區域和路人載入完才淡入（中央的聖誕樹、路人才不會晚出現）
  async function enterWorld() {
    placePlayerAt(worldConfig.spawn.place)
    const crowd = loadTownsfolk().catch((error) => console.error('路人載入失敗：', error))
    await arriveAt(worldConfig.spawn.place)
    await crowd
    await fadeTo(0)
    teleporting = false
    loadArrival().catch((error) => console.error('傳送動畫載入失敗：', error))
    if (queued) teleportTo(queued)
  }

  // 每一部分依賴哪些 config：開發面板改了某個 config，只重新套用用到它的部分
  const parts = [
    { configs: [worldConfig, styleConfig, outerConfig], apply: rebuildTerrain },
    { configs: [worldConfig, styleConfig, townConfig, outerConfig], apply: roads.build }, // 放射路在郵局、薑餅屋那段斷開（看建築的深度）；外圈的支路
    { configs: [townConfig, worldConfig, styleConfig, interiorConfig, outerConfig, activityConfig], apply: rebuildTown }, // 室內的互動（階段 5）跟著室內重建
    { configs: [styleConfig], apply: () => (sky.applyStyle(), applySurfaceStyle()) },
    { configs: [timeConfig], apply: () => time.apply() },
    { configs: [cameraConfig], apply: applyCamera },
    { configs: [playerConfig], apply: rebuildPlayerModel },
    { configs: [characterConfig, playerConfig, worldConfig], apply: buildTownsfolk }, // 路人用玩家的比例、世界的種子和環狀路
    { configs: [vehicleConfig, teleportConfig, worldConfig, outerConfig], apply: () => vehicles.applyConfig() }, // 飛天雪橇的外觀在傳送設定；地形變了要重新放到地上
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
    townsfolk?.setCount(characterConfig.townsfolk.count[stores.settings.quality])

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
    if (stores.player.interactRequest) {
      stores.player.interactRequest = false
      interactPending = true
    }
    const target = stores.player.teleportTarget
    if (target) {
      stores.player.teleportTarget = null
      if (!teleporting) teleportTo(target)
      else {
        queued = target // 傳送途中又選了別的地點：改去新的地點
        arrival?.skip()
      }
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

  // 駕駛的輸入：前後是油門（往後是煞車、倒車）、左右是轉向；手機搖桿優先
  function readDriving() {
    const stick = stores.player.stick
    if (Math.hypot(stick.x, stick.y) > movementConfig.stickDeadZone) return { throttle: stick.y, steer: stick.x }
    const keys = input.keyboardVector()
    return { throttle: Math.sign(keys.y), steer: Math.sign(keys.x) } // 鍵盤斜著按也是油門、方向盤都到底
  }

  let indoors = null // 玩家在哪個地點的屋裡（places.js 的 id），屋外是 null
  function updatePlayer(dt, elapsed) {
    // 傳送動畫播放中、傳送途中全黑時不能動（才不會離開動畫的落點）：拖曳、縮放照樣讀出來但丟掉，才不會累積到播完
    const locked = (arrival?.locked ?? false) || (teleporting && stores.world.fade === 1)
    const look = input.takeLook()
    const zoom = input.takeZoom()
    if (!locked) {
      cameraRig.rotate(look.dx, look.dy)
      cameraRig.zoom(zoom.notches, zoom.scale)
    }
    if (interactPending) {
      interactPending = false
      if (!locked) interactions.trigger()
    }

    // 交通工具：駕駛中玩家跟著交通工具（腳底的位置），下車時站到旁邊
    vehicles.update(dt, { player: player.position, controls: locked ? NO_DRIVE : readDriving(), elapsed, hipHeight: playerModel.hipHeight })
    const exit = vehicles.takeExit()
    if (exit) player.placeAt(exit.x, exit.z, exit.heading)
    const drive = vehicles.driving
    if (drive) {
      player.position.copy(drive.position)
      player.heading = drive.heading
      if (vehicleHeading !== null) cameraRig.yaw += angleDifference(vehicleHeading, drive.heading) // 鏡頭跟著交通工具轉
    } else {
      const move = locked ? NO_MOVE : readMovement()
      player.update(dt, { ...move, autoRun: stores.settings.autoRun, indoors: indoors !== null })
      if (cameraRig.view === 'first') player.heading = cameraRig.yaw // 第一人稱：身體面向視線
    }
    vehicleHeading = drive?.heading ?? null
    // 互動：駕駛中只有「下車」；飛天雪橇在煙囪上方時換成「丟禮物進煙囪」「從煙囪進屋」（降落中什麼都沒有）
    const sky = drive?.kind === 'sleigh' && vehicles.interaction ? activities.skyPoint(player.position) : null
    interactions.update(player.position, locked ? null : (sky ?? vehicles.interaction))
    stores.world.driving = drive?.id ?? null

    // 進出室內（spec 7）：外殼和室內的顯示、燈光、下雪
    const place = entrances.update(player.position, dt, elapsed, { firstPerson: cameraRig.view === 'first' })
    if (place !== indoors) {
      indoors = place
      stores.world.indoors = place
      time.setIndoor(place !== null)
      snow.object.visible = place === null
    }

    if (drive && vehicles.placeRider(playerModel.object)) {
      playerModel.update(dt, { speed: 0, runAmount: 0, pose: drive.pose }) // 外觀放在座位上，跟著交通工具傾斜
    } else {
      if (playerModel.object.parent !== scene) scene.add(playerModel.object) // 剛下車：從交通工具拿回來
      playerModel.object.position.copy(player.position)
      playerModel.object.rotation.y = Math.PI - player.heading // 外觀面向 +Z，換成方位角
      playerModel.update(dt, { speed: player.speed, runAmount: player.runAmount, holding: activities.holding })
    }
    activities.update(dt, elapsed, { playerModel }) // 拿著的東西掛到外觀上、送禮物的光柱

    // 第三人稱：往前走（開）時鏡頭慢慢轉到角色（交通工具）後方（拖曳中、橫走、往回走、倒車時不轉）
    const speed = drive ? Math.max(0, drive.speed) : player.speed
    const forwardness = drive ? 1 : Math.max(0, Math.cos(player.heading - cameraRig.yaw))
    const followAmount = input.dragging ? 0 : Math.min(1, speed / movementConfig.walkSpeed) * forwardness
    cameraRig.update(dt, player, {
      followAmount,
      limit: entrances.limitCamera,
      extraDistance: drive?.camera.extraDistance ?? 0,
      targetHeight: drive?.camera.targetHeight,
    })
    // 第一人稱不畫自己；第三人稱的鏡頭被牆擋到太靠近角色時也不畫
    playerModel.object.visible = cameraRig.view === 'third' && cameraRig.distance > cameraConfig.thirdPerson.hidePlayerWithin
    // 傳送動畫：接手鏡頭和玩家外觀（袋子裡不畫、跳出來的弧線）
    if (arrival?.active) arrival.update(dt, { playerObject: playerModel.object, firstPerson: cameraRig.view === 'first' })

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
    townsfolk?.update(dt, { player: player.position })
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
  enterWorld()
  window.addEventListener('resize', resize)
  renderer.setAnimationLoop(render)

  return {
    applyConfig,
    // 開發時除錯用（main.js 只在開發模式掛到 window）
    // render(timestamp)：手動推進一格畫面（瀏覽器在背景、畫面迴圈停住時測試用）
    debug: {
      renderer,
      scene,
      camera,
      time,
      forest,
      zones,
      entrances,
      snow,
      post,
      player,
      cameraRig,
      vehicles,
      interactions,
      activities,
      enterChimney,
      placePlayerAt,
      render,
      getArrival: () => arrival, // 傳送動畫（載入後才有）
      getTownsfolk: () => townsfolk, // 路人（載入後才有）
    },
  }
}
