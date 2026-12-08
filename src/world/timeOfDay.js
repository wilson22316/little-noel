// 白天／夜晚（spec 9）：燈光、天空、霧、海的顏色在兩組數值之間漸變
// amount：0 = 白天、1 = 夜晚；窗戶、路燈、燈串等用 onChange 跟著變
// 進屋（spec 7）：環境光換成室內的暖色、太陽光變弱，也是漸變
import * as THREE from 'three'
import { timeConfig } from '../config/time.js'

const SUN_DISTANCE = 100 // 太陽光放在目標點多遠的地方（只影響陰影範圍的計算）

export function createTimeOfDay({ scene, renderer, sky, island }) {
  const ambient = new THREE.HemisphereLight()
  const sun = new THREE.DirectionalLight()
  scene.add(ambient, sun, sun.target)
  scene.fog = new THREE.Fog()

  let amount = 0 // 目前的夜晚程度
  let target = 0 // 要漸變到的夜晚程度
  let indoor = 0 // 目前在室內的程度（0 = 屋外、1 = 屋裡）
  let indoorTarget = 0
  const listeners = new Set()
  const sunDirection = new THREE.Vector3()
  const dayColor = new THREE.Color()
  const nightColor = new THREE.Color()
  const seaColor = new THREE.Color()
  const indoorColor = new THREE.Color()

  function mix(a, b) {
    return a + (b - a) * amount
  }
  function mixColor(out, day, night) {
    return out.copy(dayColor.set(day)).lerp(nightColor.set(night), amount)
  }

  function apply() {
    const d = timeConfig.day
    const n = timeConfig.night

    mixColor(sky.uniforms.topColor.value, d.skyTop, n.skyTop)
    mixColor(sky.uniforms.horizonColor.value, d.skyHorizon, n.skyHorizon)
    mixColor(sky.uniforms.bottomColor.value, d.skyBottom, n.skyBottom)
    sky.uniforms.stars.value = mix(d.stars, n.stars)

    mixColor(scene.fog.color, d.skyHorizon, n.skyHorizon)
    scene.fog.near = mix(d.fogNear, n.fogNear)
    scene.fog.far = mix(d.fogFar, n.fogFar)

    mixColor(ambient.color, d.ambientSky, n.ambientSky)
    mixColor(ambient.groundColor, d.ambientGround, n.ambientGround)
    ambient.intensity = mix(d.ambientIntensity, n.ambientIntensity)
    mixColor(sun.color, d.sunColor, n.sunColor)
    sun.intensity = mix(d.sunIntensity, n.sunIntensity)
    if (indoor > 0) {
      ambient.color.lerp(mixColor(indoorColor, d.indoorAmbientSky, n.indoorAmbientSky), indoor)
      ambient.groundColor.lerp(mixColor(indoorColor, d.indoorAmbientGround, n.indoorAmbientGround), indoor)
      ambient.intensity += (mix(d.indoorAmbientIntensity, n.indoorAmbientIntensity) - ambient.intensity) * indoor
      sun.intensity += (mix(d.indoorSunIntensity, n.indoorSunIntensity) - sun.intensity) * indoor
    }
    sunDirection
      .set(mix(d.sunDirection.x, n.sunDirection.x), mix(d.sunDirection.y, n.sunDirection.y), mix(d.sunDirection.z, n.sunDirection.z))
      .normalize()
    placeSun()

    renderer.toneMappingExposure = mix(d.exposure, n.exposure)
    island.setSeaColor(mixColor(seaColor, d.seaColor, n.seaColor))

    for (const listener of listeners) listener(amount)
  }

  // 太陽光跟著目標點（之後是玩家）移動，方向不變
  function placeSun() {
    sun.position.copy(sun.target.position).addScaledVector(sunDirection, SUN_DISTANCE)
  }

  /** 設定要切到白天或夜晚；immediate 為 true 時不漸變 */
  function setTime(time, immediate = false) {
    target = time === 'night' ? 1 : 0
    if (immediate) {
      amount = target
      apply()
    }
  }

  /** 進屋或出門（燈光漸變） */
  function setIndoor(value) {
    indoorTarget = value ? 1 : 0
  }

  function update(dt) {
    if (amount === target && indoor === indoorTarget) return
    amount = approach(amount, target, dt / timeConfig.transitionSeconds)
    indoor = approach(indoor, indoorTarget, dt / timeConfig.indoorTransitionSeconds)
    apply()
  }

  /** 讓太陽光（與之後的陰影）跟著某個位置 */
  function followTarget(position) {
    sun.target.position.copy(position)
    placeSun()
  }

  return {
    sun,
    apply,
    setTime,
    setIndoor,
    update,
    followTarget,
    /** 註冊日夜變化時要做的事，註冊當下會先呼叫一次 */
    onChange(listener) {
      listeners.add(listener)
      listener(amount)
      return () => listeners.delete(listener)
    },
    get amount() {
      return amount
    },
  }
}

function approach(value, target, step) {
  return target > value ? Math.min(target, value + step) : Math.max(target, value - step)
}
