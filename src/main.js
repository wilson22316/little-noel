// 程式進入點：組裝 Vue 介面、Pinia 和 3D 世界
import { createPinia } from 'pinia'
import { createApp } from 'vue'
import App from './App.vue'
import { usePlayerStore } from './stores/player.js'
import { persistSettings, useSettingsStore } from './stores/settings.js'
import { useWorldStore } from './stores/world.js'
import './style.css'
import { createWorld } from './world/index.js'

const pinia = createPinia()
createApp(App).use(pinia).mount('#ui')

const settings = useSettingsStore(pinia)
persistSettings(settings)

// world 不能 import Vue 或 Pinia，所以由這裡把 store 交給它
const world = createWorld({
  canvas: document.querySelector('#world'),
  stores: { world: useWorldStore(pinia), settings, player: usePlayerStore(pinia) },
})

// 開發模式才載入 lil-gui 調整面板；正式版 build 時這段會整個被移除
if (import.meta.env.DEV) {
  window.__littleNoel = world.debug // 除錯用：在瀏覽器主控台查看場景
  import('./dev/devPanel.js').then(({ createDevPanel }) => {
    createDevPanel({ onChange: world.applyConfig })
  })
}
