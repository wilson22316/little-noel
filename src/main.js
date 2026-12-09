// 程式進入點：組裝 Vue 介面、Pinia 和 3D 世界
import { createPinia } from 'pinia'
import { createApp } from 'vue'
import App from './App.vue'
import { persistActivities, useActivitiesStore } from './stores/activities.js'
import { usePlayerStore } from './stores/player.js'
import { createAudio } from './audio/index.js'
import { persistSettings, useSettingsStore } from './stores/settings.js'
import { useWorldStore } from './stores/world.js'
import './style.css'
import { createWorld } from './world/index.js'

const pinia = createPinia()
createApp(App).use(pinia).mount('#ui')

const settings = useSettingsStore(pinia)
persistSettings(settings)
const activities = useActivitiesStore(pinia)
persistActivities(activities)

// world 和 audio 不能 import Vue 或 Pinia，所以由這裡把 store 交給它們
const worldStore = useWorldStore(pinia)
const world = createWorld({
  canvas: document.querySelector('#world'),
  stores: { world: worldStore, settings, player: usePlayerStore(pinia), activities },
})
const audio = createAudio({ stores: { world: worldStore, settings } }) // 第一次點擊或觸控之後才會出聲

// 開發模式才載入 lil-gui 調整面板；正式版 build 時這段會整個被移除
if (import.meta.env.DEV) {
  window.__littleNoel = { ...world.debug, audio: audio.debug } // 除錯用：在瀏覽器主控台查看場景、聲音
  import('./dev/devPanel.js').then(({ createDevPanel }) => {
    createDevPanel({
      onChange: (config) => {
        world.applyConfig(config)
        audio.applyConfig(config)
      },
    })
  })
}
