// 聲音（spec 10）：背景音樂（公共領域的聖誕歌，用程式演奏）、環境音（合成的風聲、爐火聲）和互動音效（階段 5），
// 全部用 Web Audio，不用音檔
// 和 world 一樣是純 JS，不 import Vue 或 Pinia；需要的 store 由 main.js 傳進來
// （音量在 settings，玩家在不在屋裡、要播的音效在 world）
// - 瀏覽器規定要等使用者第一次點擊、觸控或按鍵才能出聲；iOS 還要在那個事件裡播一段無聲的音才會真的打開
// - 分頁切到背景、或兩個音量都是 0 時暫停（AudioContext suspend，音樂停在原地）
import { audioConfig } from '../config/audio.js'
import { createAmbience } from './ambience.js'
import { createMusic } from './music.js'
import { createSfx } from './sfx.js'

const UNLOCK_EVENTS = ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click']
const MS_PER_SECOND = 1000
const STEREO = 2
const OFFLINE_SAMPLE_RATE = 44100

/**
 * @param {object} options
 * @param {{ settings: object, world: object }} options.stores main.js 傳進來的 Pinia store
 */
export function createAudio({ stores }) {
  let context = null
  let graph = null
  let tickTimer = null
  let wantedBefore = null
  const applied = { music: null, sfx: null, indoors: undefined }

  const volume = (value) => value ** audioConfig.volumeCurve

  // 總音量 → 壓縮器（避免爆音）→ 喇叭；音樂有自己的音量，環境音和互動音效共用音效音量
  function buildGraph(target) {
    const master = target.createGain()
    master.gain.value = audioConfig.master
    master.connect(target.createDynamicsCompressor()).connect(target.destination)
    const musicBus = target.createGain()
    const sfxBus = target.createGain()
    musicBus.gain.value = 0
    sfxBus.gain.value = 0
    musicBus.connect(master)
    sfxBus.connect(master)
    return {
      master,
      musicBus,
      sfxBus,
      music: createMusic(target, musicBus),
      ambience: createAmbience(target, sfxBus),
      sfx: createSfx(target, sfxBus),
    }
  }

  function start() {
    const AudioContextClass = window.AudioContext ?? window.webkitAudioContext
    if (!AudioContextClass) return
    // iOS：當成「播放」類的聲音，手機切到靜音模式也聽得到（代價：會讓其他 App 正在放的音樂暫停，spec 15）
    if (navigator.audioSession) navigator.audioSession.type = 'playback'
    context = new AudioContextClass()
    // resume、suspend 要等一下才完成；完成時再對一次，中途又被切回來的那次才不會漏掉
    context.addEventListener('statechange', refresh)
    graph = buildGraph(context)
    stores.world.sounds.splice(0) // 還沒出聲之前排的音效不補播
    tickTimer = setInterval(tick, audioConfig.tick * MS_PER_SECOND)
  }

  // 要不要出聲：分頁看得到、至少一個音量不是 0
  function wanted() {
    return document.visibilityState === 'visible' && (stores.settings.musicVolume > 0 || stores.settings.sfxVolume > 0)
  }

  function refresh() {
    if (!context) return
    if (wanted()) {
      if (context.state !== 'running') context.resume().catch(() => {}) // 不在使用者操作裡可能會失敗，下次點擊再試
    } else if (context.state === 'running') {
      context.suspend()
    }
  }

  // 第一次點擊、觸控、按鍵：建立聲音；之後每次操作都檢查一下（iOS 來電等打斷之後要靠操作才能恢復）
  function onGesture() {
    if (!context) start()
    if (!context || context.state === 'running' || !wanted()) return
    const silent = context.createBufferSource()
    silent.buffer = context.createBuffer(1, 1, context.sampleRate)
    silent.connect(context.destination)
    silent.start()
    refresh()
  }

  // 設定和地點有變就套用
  function sync() {
    const s = stores.settings
    const now = context.currentTime
    if (s.musicVolume !== applied.music) {
      applied.music = s.musicVolume
      graph.musicBus.gain.setTargetAtTime(volume(s.musicVolume) * audioConfig.music.level, now, audioConfig.volumeSmoothing)
    }
    if (s.sfxVolume !== applied.sfx) {
      applied.sfx = s.sfxVolume
      graph.sfxBus.gain.setTargetAtTime(volume(s.sfxVolume), now, audioConfig.volumeSmoothing)
    }
    if (stores.world.indoors !== applied.indoors) {
      applied.indoors = stores.world.indoors
      graph.ambience.setPlace(applied.indoors, now)
    }
    const want = wanted()
    if (want !== wantedBefore) {
      wantedBefore = want
      refresh()
    }
  }

  function tick() {
    sync()
    const sounds = stores.world.sounds.length ? stores.world.sounds.splice(0) : [] // 暫停中也拿走（不補播）
    if (context.state !== 'running') return
    graph.music.update(context.currentTime, audioConfig.lookahead)
    graph.ambience.update(context.currentTime, audioConfig.lookahead)
    for (const name of sounds) graph.sfx.play(name, context.currentTime)
  }

  for (const type of UNLOCK_EVENTS) window.addEventListener(type, onGesture, { capture: true, passive: true })
  document.addEventListener('visibilitychange', refresh)

  /**
   * 開發面板改了 audioConfig：即時套用（CLAUDE.md：調整面板要能即時調 config）
   * 音量、地點相關的值清掉快取，下一次 tick 重新套用；只在建立時讀一次的值在這裡直接改
   * 殘響的 seconds、decay 和 startDelay 要重新整理才會生效
   */
  function applyConfig(config) {
    if (config !== audioConfig || !context) return // 還沒點過畫面時還沒有聲音，之後建立時就會用新的值
    applied.music = null
    applied.sfx = null
    applied.indoors = undefined
    const now = context.currentTime
    graph.master.gain.setTargetAtTime(audioConfig.master, now, audioConfig.volumeSmoothing)
    graph.music.applyConfig(now)
    graph.ambience.applyConfig(now)
    graph.sfx.applyConfig(now)
    clearInterval(tickTimer)
    tickTimer = setInterval(tick, audioConfig.tick * MS_PER_SECOND)
  }

  /**
   * 開發用：用 OfflineAudioContext 算出 seconds 秒的聲音（不會播出來），回傳音量確認不是無聲
   * @param {object} [options] music、ambience：要不要算；place：環境音的地點（null 是屋外）；sfx：一開始播哪個互動音效
   */
  async function renderOffline(seconds, { music = true, ambience = true, place = null, sfx = null } = {}) {
    const offline = new OfflineAudioContext(STEREO, Math.ceil(seconds * OFFLINE_SAMPLE_RATE), OFFLINE_SAMPLE_RATE)
    const g = buildGraph(offline)
    g.musicBus.gain.value = music ? volume(stores.settings.musicVolume) * audioConfig.music.level : 0
    g.sfxBus.gain.value = ambience ? volume(stores.settings.sfxVolume) : 0
    g.ambience.setPlace(place, 0)
    if (sfx) {
      // 音效自己接一個音量（照音效音量），不受 ambience 開關影響
      const bus = offline.createGain()
      bus.gain.value = volume(stores.settings.sfxVolume)
      bus.connect(g.master)
      createSfx(offline, bus).play(sfx, 0)
    }
    for (let t = 0; t < seconds; t += audioConfig.tick) {
      g.music.update(t, audioConfig.lookahead)
      g.ambience.update(t, audioConfig.lookahead)
    }
    const buffer = await offline.startRendering()
    const data = buffer.getChannelData(0)
    let sum = 0
    let peak = 0
    for (const value of data) {
      sum += value * value
      peak = Math.max(peak, Math.abs(value))
    }
    return { seconds, rms: Math.sqrt(sum / data.length), peak }
  }

  return {
    applyConfig,
    debug: {
      /** AudioContext 的狀態：running／suspended／interrupted；還沒點過畫面時是 null */
      get state() {
        return context?.state ?? null
      },
      get context() {
        return context
      },
      renderOffline,
    },
  }
}
