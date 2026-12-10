// 目前的風格預設（spec 3、17.5）：style.js 的 presets；設定彈窗換風格時由 index.js 切換
// 燈光、天空、霧這些 time.js 的數值，風格預設有寫就用風格的（timeValue）
import { styleConfig } from '../config/style.js'
import { timeConfig } from '../config/time.js'

let active = styleConfig.defaultPreset

/** 換風格（style.js 的 presets 的 id；沒有這個 id 就不換） */
export function setStylePreset(id) {
  if (id in styleConfig.presets) active = id
}

/** 目前的風格預設 { toneMapping, post, day, night } */
export function stylePreset() {
  return styleConfig.presets[active]
}

/** time.js 白天或夜晚（time：'day'／'night'）的某個數值，套上目前風格的覆寫 */
export function timeValue(time, key) {
  return stylePreset()[time]?.[key] ?? timeConfig[time][key]
}
