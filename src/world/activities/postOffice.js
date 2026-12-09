// 郵局的互動（roadmap 階段 5、spec 16）：寫信給聖誕老人、投進 "Letters to Santa" 郵筒；找包禮物的小精靈換上聖誕老人裝、領禮物袋
// - 寫信：寫信桌打開 Vue 的寫信彈窗（stores.activities.letterOpen）；寫好之後手上拿著信，再去郵筒投信
// - 信的內容只在彈窗裡（src/ui/LetterDialog.vue），這裡和 store 都只知道「寫好了」，不知道寫了什麼
// 座標是建築自己的座標（同 interiors/postOffice.js），高度是世界高度（地板已經算進去）
import * as THREE from 'three'
import { activityConfig } from '../../config/activities.js'
import { createConfetti } from '../teleport/confetti.js'
import { createEnvelopeModel } from './props.js'

const SLOT_TURN = Math.PI / 2 // 信封長邊轉成沿著投信口（郵筒的正面朝 +X）
const ARC = 0.35 // 信飛過去的弧線最高多高（公尺）
const START_OUT = 0.3 // 信從玩家前面多遠飛出去

/**
 * @param {object} options
 * @param {object} options.anchors interiors/postOffice.js 的 anchors（letterDesk、santaMailbox、workbench）
 * @param {number} options.floorY 地板的高度
 * @param {{ cheer(x: number, z: number): void }} options.elves 包禮物的小精靈歡呼（面向 x、z）
 * @param {object} options.context activities.js 的 createActivityContext
 */
export function createPostOfficeActivities({ anchors, floorY, elves, context }) {
  const c = activityConfig.postOffice
  const state = context.state
  const object = new THREE.Group()
  let player = { x: 0, z: 0 }

  // 飛進郵筒的信（平常看不到）
  const envelope = createEnvelopeModel()
  envelope.object.visible = false
  const confetti = createConfetti()
  object.add(envelope.object, confetti.object)
  const slot = anchors.santaMailbox
  const from = new THREE.Vector3()
  const to = new THREE.Vector3(slot.x, slot.y, slot.z)
  let flight = null // { time }

  function postLetter() {
    state.holdingLetter = false
    state.lettersSent += 1
    // 從玩家前面（往郵筒的方向）飛出去
    const dx = slot.x - player.x
    const dz = slot.z - player.z
    const distance = Math.hypot(dx, dz) || 1
    from.set(player.x + (dx / distance) * START_OUT, floorY + c.mailbox.hold, player.z + (dz / distance) * START_OUT)
    flight = { time: 0 }
    envelope.object.visible = true
    context.sound('letter')
  }

  function updateFlight(dt) {
    if (!flight) return
    const m = c.mailbox
    flight.time += dt
    const o = envelope.object
    if (flight.time < m.flySeconds) {
      const k = flight.time / m.flySeconds
      o.position.lerpVectors(from, to, k)
      o.position.y += ARC * 4 * k * (1 - k)
      o.rotation.set(0, SLOT_TURN * k, 0)
      o.scale.setScalar(1)
      return
    }
    // 縮進投信口
    const k = Math.min(1, (flight.time - m.flySeconds) / m.sinkSeconds)
    o.position.set(to.x - k * envelope.depth, to.y, to.z)
    o.rotation.set(0, SLOT_TURN, 0)
    o.scale.setScalar(Math.max(1 - k, Number.EPSILON))
    if (k < 1) return
    flight = null
    o.visible = false
    elves.cheer(slot.x, slot.z)
    context.notice('letterSent')
  }

  // 包禮物的小精靈：還沒換裝 → 換上聖誕老人裝；穿著聖誕老人裝 → 領禮物袋（送禮中不能再領）
  const santa = () => context.settings.outfit === 'santa'
  const workbench = anchors.workbench

  const interactions = [
    {
      kind: 'writeLetter',
      target: 'desk',
      x: anchors.letterDesk.x + c.desk.out,
      z: anchors.letterDesk.z,
      radius: c.desk.radius,
      enabled: () => !state.holdingLetter && !state.letterOpen && !flight,
      run() {
        state.letterOpen = true
      },
    },
    {
      kind: 'postLetter',
      target: 'mailbox',
      x: slot.x + c.mailbox.out,
      z: slot.z,
      radius: c.mailbox.radius,
      enabled: () => state.holdingLetter && !flight,
      run: postLetter,
    },
    {
      get kind() {
        return santa() ? 'takeSack' : 'dress'
      },
      target: 'elf',
      x: workbench.x,
      z: workbench.z + c.elf.out,
      radius: c.elf.radius,
      enabled: () => !santa() || !state.delivery.active,
      run() {
        if (santa()) {
          state.delivery = { active: true, delivered: [], homeGift: false }
          context.sound('sparkle')
          context.notice('sackTaken')
        } else {
          context.settings.outfit = 'santa' // world 看到設定變了就換外觀（同設定彈窗的「外觀」）
          confetti.burst(new THREE.Vector3(player.x, floorY, player.z), floorY)
          context.sound('celebrate')
          context.notice('dressed')
        }
        elves.cheer(player.x, player.z)
      },
    },
  ]

  return {
    object,
    interactions,
    update(dt, _elapsed, { player: playerLocal }) {
      player = playerLocal
      updateFlight(dt)
      confetti.update(dt)
    },
    dispose() {
      envelope.dispose()
      confetti.dispose()
    },
  }
}
