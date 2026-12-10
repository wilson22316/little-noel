// 遊樂設施（roadmap 階段 7、spec 18.1）：區域模組回傳的設施登記在這裡，上車處加上互動提示（「搭摩天輪」…）
// 上車、下車的淡出淡入和鏡頭由 index.js 處理；設施自己只管轉、選座位、什麼時候坐完一趟
//
// 設施（區域回傳的 rides 裡的一筆）：
// { id, kind, board: { x, z, heading }, begin(), seat(out), done, end() }
// - id：設施的 id（ui.js 的 rides.names 查中文名稱）；kind：互動提示的種類（ui.js 的 interact.labels，例如 rideWheel → 搭摩天輪）
// - board：上車處（世界座標）；下來時站在這裡、面向 heading（方位角，弧度，面向設施）
// - begin()：畫面全黑時呼叫，選好座位、開始一趟；end()：下來時呼叫
// - seat(out)：每格寫入眼睛的世界座標 out.position（THREE.Vector3）和座位面向的方位角 out.heading、俯仰角 out.pitch（弧度）
// - done：坐完一趟了（index.js 看到就讓玩家下來）
import { rideConfig } from '../../config/rides.js'

/**
 * @param {object} options
 * @param {object} options.interactions 互動提示（interactions.js）
 * @param {(id: string) => void} options.onBoard 走到上車處按了「搭…」
 * @param {(ride: object) => void} options.onRemove 設施被拿掉時（開發面板重建區域）：搭乘中就要直接下來
 */
export function createRides({ interactions, onBoard, onRemove }) {
  const rides = new Map() // id → { ride, point }

  return {
    add(ride) {
      const point = interactions.add({
        kind: ride.kind,
        target: ride.id,
        x: ride.board.x,
        z: ride.board.z,
        radius: rideConfig.boardRadius,
        run: () => onBoard(ride.id),
      })
      rides.set(ride.id, { ride, point })
    },
    remove(ride) {
      const entry = rides.get(ride.id)
      if (entry?.ride !== ride) return
      interactions.remove(entry.point)
      rides.delete(ride.id)
      onRemove(ride)
    },
    /** 用 id 找設施（還沒載入是 undefined） */
    get(id) {
      return rides.get(id)?.ride
    },
  }
}
