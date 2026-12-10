// 玩家設定（spec 11）：UI 寫入、world 讀取，存在 localStorage
import { defineStore } from 'pinia'
import { audioConfig } from '../config/audio.js'
import { playerConfig } from '../config/player.js'
import { renderConfig } from '../config/render.js'
import { styleConfig } from '../config/style.js'
import { teleportConfig } from '../config/teleport.js'
import { timeConfig } from '../config/time.js'

const STORAGE_KEY = 'little-noel:settings'
const TIMES = ['day', 'night']
const TELEPORT_ANIMATIONS = ['full', 'short', 'skip']

function defaults() {
  // 觸控裝置（手機、平板）預設用比較省電的畫質
  const touch = window.matchMedia('(pointer: coarse)').matches
  return {
    autoRun: true, // 自動奔跑：朝同一方向走一陣子後自動變跑（只影響電腦鍵盤）
    quality: touch ? renderConfig.defaultQuality.touch : renderConfig.defaultQuality.desktop,
    timeOfDay: timeConfig.defaultTime,
    outfit: playerConfig.defaultOutfit, // 角色外觀（player.js 的 outfits）
    teleportAnimation: teleportConfig.defaultAnimation, // 傳送動畫：full 完整版／short 短版／skip 跳過
    musicVolume: audioConfig.defaultMusicVolume, // 音樂音量（0～1）
    sfxVolume: audioConfig.defaultSfxVolume, // 音效音量（0～1：環境音和階段 5 的互動音效）
    style: styleConfig.defaultPreset, // 風格（style.js 的 presets：toy 明亮玩具鎮／paper 紙上雪光，spec 17.5）
  }
}

function isVolume(value) {
  return typeof value === 'number' && value >= 0 && value <= 1
}

// 讀取存過的設定；值不合法就用預設值
function load() {
  const result = defaults()
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {}
    if (typeof saved.autoRun === 'boolean') result.autoRun = saved.autoRun
    if (saved.quality in renderConfig.quality) result.quality = saved.quality
    if (TIMES.includes(saved.timeOfDay)) result.timeOfDay = saved.timeOfDay
    if (saved.outfit in playerConfig.outfits) result.outfit = saved.outfit
    if (TELEPORT_ANIMATIONS.includes(saved.teleportAnimation)) result.teleportAnimation = saved.teleportAnimation
    if (isVolume(saved.musicVolume)) result.musicVolume = saved.musicVolume
    if (isVolume(saved.sfxVolume)) result.sfxVolume = saved.sfxVolume
    if (saved.style in styleConfig.presets) result.style = saved.style
  } catch {
    // 讀不到或格式壞掉就用預設值
  }
  return result
}

export const useSettingsStore = defineStore('settings', {
  state: load,
  actions: {
    toggleTimeOfDay() {
      this.timeOfDay = this.timeOfDay === 'night' ? 'day' : 'night'
    },
  },
})

/** 設定一有變動就存起來（main.js 呼叫一次） */
export function persistSettings(store) {
  store.$subscribe((_mutation, state) => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    } catch {
      // 無痕模式等情況可能不能存，不影響遊玩
    }
  })
}
