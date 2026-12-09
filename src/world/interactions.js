// 互動提示（spec 4.6）：世界裡可以「按一下就做某件事」的點，例如上車、下車；階段 5 的戳小貓、掛吊飾、寄信也用這個
// - 每一格找玩家附近最近的一個點，寫進 stores.world.interaction = { kind, target, name }，介面照著顯示按鈕
// - 電腦按 E（input.js）、手機點按鈕（stores.player.interact()）都會呼叫 trigger()，執行目前那個點的 run()
//
// 互動點：{ kind, target, name?, x, z, radius, run(), enabled?() }
// - kind：做什麼（介面用 src/config/ui.js 的 interact.labels 換成按鈕文字，例如 board → 上車）
// - target：對象的 id（交通工具、貓…）；name：對象的中文名稱（按鈕上顯示，可省略）
// - x、z、radius：玩家在這個圓裡才會出現（位置會變的東西直接改 x、z）；enabled() 回傳 false 時暫時不出現
export function createInteractions({ store }) {
  const points = new Set()
  let current = null

  function publish(point) {
    if (point === current) return
    current = point
    store.interaction = point ? { kind: point.kind, target: point.target, name: point.name ?? null } : null
  }

  return {
    /** 加入互動點（回傳同一個物件，方便之後 remove） */
    add(point) {
      points.add(point)
      return point
    },
    remove(point) {
      points.delete(point)
      if (point === current) publish(null)
    },
    /**
     * 每一格更新目前的互動
     * @param {{ x: number, z: number }} position 玩家的位置
     * @param {object | null} [override] 不照距離找：給一個點就只顯示它（例如駕駛中只有「下車」），給 null 就什麼都不顯示（傳送中）
     */
    update(position, override) {
      if (override !== undefined) {
        publish(override)
        return
      }
      let best = null
      let bestDistance = Infinity
      for (const point of points) {
        if (point.enabled && !point.enabled()) continue
        const distance = Math.hypot(position.x - point.x, position.z - point.z)
        if (distance < point.radius && distance < bestDistance) {
          best = point
          bestDistance = distance
        }
      }
      publish(best)
    },
    /** 執行目前的互動（按 E 或點按鈕） */
    trigger() {
      current?.run()
    },
  }
}
