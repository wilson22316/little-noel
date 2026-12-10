// 白天／夜晚（spec 9）：燈光、天空、霧、海的顏色在兩組數值之間漸變
// amount：0 = 白天、1 = 夜晚；窗戶、路燈、燈串等用 onChange 跟著變
// 進屋（spec 7）：環境光換成室內的暖色、太陽光變弱，也是漸變
// 數值是 time.js 再套上目前風格的覆寫（stylePreset.js，spec 17.5）；鳥瞰時霧換另一組距離（setFogOverride，spec 17.6）
import * as THREE from 'three'
import { timeConfig } from '../config/time.js'
import { timeValue } from './stylePreset.js'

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
  const fogOverride = { near: 0, far: 0, amount: 0 } // 鳥瞰的霧：amount 0 不用、1 完全用

  // 白天、夜晚的數值（套上風格的覆寫）
  const day = (key) => timeValue('day', key)
  const night = (key) => timeValue('night', key)

  // 白天和夜晚之間：key 是 time.js 的數值或顏色的名稱
  function mix(key) {
    const a = day(key)
    return a + (night(key) - a) * amount
  }
  function mixColor(out, key) {
    return out.copy(dayColor.set(day(key))).lerp(nightColor.set(night(key)), amount)
  }

  function apply() {
    mixColor(sky.uniforms.topColor.value, 'skyTop')
    mixColor(sky.uniforms.horizonColor.value, 'skyHorizon')
    mixColor(sky.uniforms.bottomColor.value, 'skyBottom')
    sky.uniforms.stars.value = mix('stars')

    mixColor(scene.fog.color, 'skyHorizon')
    applyFog()

    mixColor(ambient.color, 'ambientSky')
    mixColor(ambient.groundColor, 'ambientGround')
    ambient.intensity = mix('ambientIntensity')
    mixColor(sun.color, 'sunColor')
    sun.intensity = mix('sunIntensity')
    if (indoor > 0) {
      ambient.color.lerp(mixColor(indoorColor, 'indoorAmbientSky'), indoor)
      ambient.groundColor.lerp(mixColor(indoorColor, 'indoorAmbientGround'), indoor)
      ambient.intensity += (mix('indoorAmbientIntensity') - ambient.intensity) * indoor
      sun.intensity += (mix('indoorSunIntensity') - sun.intensity) * indoor
    }
    const d = day('sunDirection')
    const n = night('sunDirection')
    sunDirection.set(d.x + (n.x - d.x) * amount, d.y + (n.y - d.y) * amount, d.z + (n.z - d.z) * amount).normalize()
    placeSun()

    renderer.toneMappingExposure = mix('exposure')
    island.setSeaColor(mixColor(seaColor, 'seaColor'))

    for (const listener of listeners) listener(amount)
  }

  // 霧的距離：人物視角照日夜，鳥瞰時漸漸換成鳥瞰的距離
  function applyFog() {
    const t = fogOverride.amount
    scene.fog.near = mix('fogNear') + (fogOverride.near - mix('fogNear')) * t
    scene.fog.far = mix('fogFar') + (fogOverride.far - mix('fogFar')) * t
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

  /** 鳥瞰的霧（spec 17.6）：near、far 是鳥瞰要的距離，amount 0 人物～1 鳥瞰 */
  function setFogOverride(near, far, value) {
    if (fogOverride.near === near && fogOverride.far === far && fogOverride.amount === value) return
    fogOverride.near = near
    fogOverride.far = far
    fogOverride.amount = value
    applyFog()
  }

  return {
    sun,
    apply,
    setFogOverride,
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
