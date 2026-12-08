// 操作設定（spec 4.2）
export const inputConfig = {
  // 電腦按鍵（KeyboardEvent.code，不受輸入法影響）
  keys: {
    forward: ['KeyW', 'ArrowUp'],
    backward: ['KeyS', 'ArrowDown'],
    left: ['KeyA', 'ArrowLeft'],
    right: ['KeyD', 'ArrowRight'],
    toggleView: ['KeyV'], // 切換第一／第三人稱
  },
  mouseSensitivity: 0.25, // 滑鼠拖曳：每移動 1 像素轉幾度
  touchSensitivity: 0.3, // 手機拖曳：每移動 1 像素轉幾度
  touchLookStart: 0.5, // 手機：從螢幕寬度的這個比例往右，拖曳是轉視角（右半邊）
}
