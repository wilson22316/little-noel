// 開發用調整面板（只在 npm run dev 時載入）：自動列出 config 的數值，改了就即時套用
import GUI from 'lil-gui'
import { activityConfig } from '../config/activities.js'
import { audioConfig } from '../config/audio.js'
import { cameraConfig } from '../config/camera.js'
import { characterConfig } from '../config/characters.js'
import { inputConfig } from '../config/input.js'
import { interiorConfig } from '../config/interiors.js'
import { movementConfig } from '../config/movement.js'
import { outerConfig } from '../config/outer.js'
import { playerConfig } from '../config/player.js'
import { renderConfig } from '../config/render.js'
import { rideConfig } from '../config/rides.js'
import { styleConfig } from '../config/style.js'
import { teleportConfig } from '../config/teleport.js'
import { timeConfig } from '../config/time.js'
import { townConfig } from '../config/town.js'
import { vehicleConfig } from '../config/vehicles.js'
import { worldConfig } from '../config/world.js'

// 面板上的分組：資料夾名稱 → config
const groups = {
  鏡頭: cameraConfig,
  移動: movementConfig,
  操作: inputConfig,
  玩家外觀: playerConfig,
  傳送: teleportConfig,
  角色: characterConfig,
  世界: worldConfig,
  小鎮: townConfig,
  外圈: outerConfig,
  交通工具: vehicleConfig,
  室內: interiorConfig,
  活動: activityConfig,
  遊樂設施: rideConfig,
  風格: styleConfig,
  日夜: timeConfig,
  繪製: renderConfig,
  聲音: audioConfig,
}

/**
 * 建立調整面板
 * @param {object} options
 * @param {(config: object) => void} options.onChange 某個 config 的數值改變時呼叫，傳入那個 config
 */
export function createDevPanel({ onChange }) {
  // 分組預設收合，手機上才不會蓋住整個畫面
  const gui = new GUI({ title: '開發調整面板', closeFolders: true })
  gui.close()
  gui.domElement.style.top = 'calc(env(safe-area-inset-top) + var(--ui-edge) * 2 + var(--ui-bar-height))' // 放在頂部列下面
  for (const [title, config] of Object.entries(groups)) {
    addFolder(gui, title, config).onChange(() => onChange(config))
  }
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
  return folder
}
