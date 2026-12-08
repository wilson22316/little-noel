// 開發用調整面板（只在 npm run dev 時載入）：自動列出 config 的數值，改了就即時套用
import GUI from 'lil-gui'
import { cameraConfig } from '../config/camera.js'
import { lightConfig } from '../config/light.js'
import { renderConfig } from '../config/render.js'
import { styleConfig } from '../config/style.js'
import { worldConfig } from '../config/world.js'

// 面板上的分組：資料夾名稱 → config
const groups = {
  鏡頭: cameraConfig,
  世界: worldConfig,
  風格: styleConfig,
  光源: lightConfig,
  繪製: renderConfig,
}

/**
 * 建立調整面板
 * @param {object} options
 * @param {() => void} options.onChange 任何數值改變時呼叫
 */
export function createDevPanel({ onChange }) {
  // 分組預設收合，手機上才不會蓋住整個畫面
  const gui = new GUI({ title: '開發調整面板', closeFolders: true })
  for (const [title, config] of Object.entries(groups)) {
    addFolder(gui, title, config)
  }
  gui.onChange(onChange)
}

// 依數值型別加上對應的控制項；物件（例如座標）變成子資料夾
function addFolder(parent, title, config) {
  const folder = parent.addFolder(title)
  for (const [key, value] of Object.entries(config)) {
    if (typeof value === 'object') {
      addFolder(folder, key, value)
    } else if (typeof value === 'string' && value.startsWith('#')) {
      folder.addColor(config, key)
    } else {
      folder.add(config, key)
    }
  }
}
