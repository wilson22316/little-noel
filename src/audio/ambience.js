// 環境音（spec 10）：屋外是一陣一陣的風聲；進屋後風聲變小變悶，有火的地方（家裡的壁爐、麵包店的磚窯）
// 加上爐火低沉的轟聲和隨機的嗶剝聲
import { audioConfig } from '../config/audio.js'
import { createNoiseBuffer } from './noise.js'

const LOOP_SECONDS = 5 // 循環播放的雜訊有多長
const CRACKLE_NOISE_SECONDS = 1 // 嗶剝聲用的雜訊長度（每次從隨機的位置開始播）
const TIME_CONSTANTS = 3 // setTargetAtTime 大約 3 個時間常數到達目標
const GUST_MIN = 0.5 // 一陣風最短是 gustSeconds 的幾倍（最長是 1.5 倍）
const CRACKLE_MIN = 0.3 // 嗶剝聲最小是 crackle 的幾倍（最大是 1.3 倍）
const SILENT = 0.0001 // 指數漸弱的終點（不能是 0）

/**
 * @param {BaseAudioContext} context
 * @param {AudioNode} output 環境音的音量（設定頁的音效音量）
 */
export function createAmbience(context, output) {
  const a = audioConfig.ambience
  const brown = createNoiseBuffer(context, LOOP_SECONDS, 'brown')
  const white = createNoiseBuffer(context, CRACKLE_NOISE_SECONDS, 'white')

  // 風：棕色雜訊 → 低通 → 音量
  const windFilter = filter('lowpass', a.wind.filter)
  const windGain = gain(0)
  loop(brown, 0).connect(windFilter).connect(windGain).connect(output)

  // 爐火：轟聲（低通的棕色雜訊，和風聲錯開半段）＋嗶剝聲（高通的短雜訊）
  const fireGain = gain(0)
  fireGain.connect(output)
  const roarFilter = filter('lowpass', a.fire.roarFilter)
  const roarGain = gain(a.fire.roar)
  loop(brown, LOOP_SECONDS / 2)
    .connect(roarFilter)
    .connect(roarGain)
    .connect(fireGain)
  const crackleFilter = filter('highpass', a.fire.crackleFilter)
  crackleFilter.connect(fireGain)

  let indoors = false
  let fire = 0 // 目前這個地方的爐火大小
  let nextGust = context.currentTime
  let nextCrackle = context.currentTime

  function gain(value) {
    const node = context.createGain()
    node.gain.value = value
    return node
  }

  function filter(type, frequency) {
    const node = context.createBiquadFilter()
    node.type = type
    node.frequency.value = frequency
    return node
  }

  function loop(buffer, offset) {
    const source = context.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.start(context.currentTime, offset)
    return source
  }

  // 屋裡、屋外的風聲：音量、平常的低通頻率、風大時的低通頻率
  function windProfile() {
    const w = a.wind
    return indoors
      ? { level: w.indoor, filter: w.indoorFilter, gustFilter: w.indoorFilter }
      : { level: w.outdoor, filter: w.filter, gustFilter: w.gustFilter }
  }

  /** 換地方：place 是屋裡的地點 id，屋外是 null */
  function setPlace(place, now) {
    indoors = place !== null
    fire = (indoors && a.places[place]) || 0
    const wind = windProfile()
    const timeConstant = a.fade / TIME_CONSTANTS
    windGain.gain.setTargetAtTime(wind.level, now, timeConstant)
    windFilter.frequency.setTargetAtTime(wind.filter, now, timeConstant)
    fireGain.gain.setTargetAtTime(fire * a.fire.level, now, timeConstant)
    nextGust = now + a.fade // 漸變完再開始一陣一陣
  }

  /** 排好 now～now + lookahead 之間的風和嗶剝聲 */
  function update(now, lookahead) {
    if (now >= nextGust) {
      const wind = windProfile()
      const strength = Math.random()
      const seconds = a.wind.gustSeconds * (GUST_MIN + Math.random())
      const timeConstant = seconds / TIME_CONSTANTS
      windGain.gain.setTargetAtTime(wind.level * (1 - a.wind.gustDepth * (1 - strength)), now, timeConstant)
      windFilter.frequency.setTargetAtTime(wind.filter + (wind.gustFilter - wind.filter) * strength, now, timeConstant)
      nextGust = now + seconds
    }
    if (fire === 0) {
      nextCrackle = now
      return
    }
    // 嗶剝聲出現的時間是隨機的（間隔是指數分布）
    // 畫面卡住而落後的直接略過（和音樂一樣），不要在同一瞬間一起響
    nextCrackle = Math.max(nextCrackle, now)
    while (nextCrackle < now + lookahead) {
      crackle(nextCrackle)
      nextCrackle += -Math.log(1 - Math.random()) / a.fire.cracklesPerSecond
    }
  }

  function crackle(time) {
    const f = a.fire
    const source = context.createBufferSource()
    source.buffer = white
    const envelope = context.createGain()
    envelope.gain.setValueAtTime(f.crackle * (CRACKLE_MIN + Math.random()), time)
    envelope.gain.exponentialRampToValueAtTime(SILENT, time + f.crackleSeconds)
    source.connect(envelope).connect(crackleFilter)
    source.start(time, Math.random() * (CRACKLE_NOISE_SECONDS - f.crackleSeconds))
    source.stop(time + f.crackleSeconds)
  }

  /** 開發面板改了 audioConfig：爐火的轟聲和濾波器（風聲、爐火大小由 setPlace 重新套用） */
  function applyConfig(now) {
    const smoothing = audioConfig.volumeSmoothing
    roarGain.gain.setTargetAtTime(a.fire.roar, now, smoothing)
    roarFilter.frequency.setTargetAtTime(a.fire.roarFilter, now, smoothing)
    crackleFilter.frequency.setTargetAtTime(a.fire.crackleFilter, now, smoothing)
  }

  setPlace(null, context.currentTime)
  return { setPlace, update, applyConfig }
}
