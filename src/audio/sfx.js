// 互動音效（spec 10、16）：全部用 Web Audio 即時合成，不用音檔；每個音效由幾個聲部組成（audio.js 的 sfx.cues）
// - bell：鈴聲（正弦波＋高兩個八度的泛音，敲下去慢慢消失），notes 一個接一個（間隔 gap）
// - noise：白雜訊經過帶通濾波器，頻率從 from 滑到 to（刷一聲、吹氣、咻～）
// - tone：一個波形，音高從 from（經過 via）滑到 to，再經過低通（狗叫、貓叫、咚）；repeat 次、間隔 gap
// 每個聲部都可以有 delay（晚多久開始）
import { audioConfig } from '../config/audio.js'
import { createNoiseBuffer } from './noise.js'

const NOISE_SECONDS = 1
const SILENT = 0.0001 // 指數變化不能到 0，用很小的值代替
const VIA_SHARE = 0.4 // tone 的音高在 40% 的時候到 via

/**
 * @param {BaseAudioContext} context
 * @param {AudioNode} output 接到哪裡（音效的音量）
 */
export function createSfx(context, output) {
  const level = context.createGain()
  level.gain.value = audioConfig.sfx.level
  level.connect(output)
  const noise = createNoiseBuffer(context, NOISE_SECONDS, 'white')

  // 音量：attack 秒升到 peak，到 end 時消失
  function envelope(start, peak, attack, end) {
    const gain = context.createGain()
    gain.gain.setValueAtTime(SILENT, start)
    gain.gain.exponentialRampToValueAtTime(peak, start + attack)
    gain.gain.exponentialRampToValueAtTime(SILENT, end)
    gain.connect(level)
    return gain
  }

  const voices = {
    bell(v, at) {
      const b = audioConfig.sfx.bell
      v.notes.forEach((frequency, i) => {
        const start = at + i * (v.gap ?? 0)
        for (const [ratio, share] of [
          [1, 1],
          [b.overtoneRatio, b.overtone],
        ]) {
          const oscillator = context.createOscillator()
          oscillator.frequency.value = frequency * ratio
          oscillator.connect(envelope(start, v.level * share, b.attack, start + v.decay))
          oscillator.start(start)
          oscillator.stop(start + v.decay)
        }
      })
    },
    noise(v, at) {
      const source = context.createBufferSource()
      source.buffer = noise
      source.loop = true
      const filter = context.createBiquadFilter()
      filter.type = 'bandpass'
      filter.Q.value = v.q
      filter.frequency.setValueAtTime(v.from, at)
      filter.frequency.exponentialRampToValueAtTime(v.to, at + v.seconds)
      source.connect(filter).connect(envelope(at, v.level, v.attack, at + v.seconds))
      source.start(at, Math.random() * NOISE_SECONDS) // 每次從雜訊的不同地方開始
      source.stop(at + v.seconds)
    },
    tone(v, at) {
      for (let k = 0; k < (v.repeat ?? 1); k++) {
        const start = at + k * (v.gap ?? 0)
        const end = start + v.seconds
        const oscillator = context.createOscillator()
        oscillator.type = v.wave
        oscillator.frequency.setValueAtTime(v.from, start)
        if (v.via) oscillator.frequency.exponentialRampToValueAtTime(v.via, start + v.seconds * VIA_SHARE)
        oscillator.frequency.exponentialRampToValueAtTime(v.to, end)
        const filter = context.createBiquadFilter()
        filter.type = 'lowpass'
        filter.frequency.value = v.filter
        oscillator.connect(filter).connect(envelope(start, v.level, v.attack, end))
        oscillator.start(start)
        oscillator.stop(end)
      }
    },
  }

  return {
    /** 在 at 秒（AudioContext 的時間）播音效；不認得的名稱不出聲 */
    play(name, at) {
      for (const voice of audioConfig.sfx.cues[name] ?? []) voices[voice.type](voice, at + (voice.delay ?? 0))
    },
    /** 開發面板改了音效的總音量 */
    applyConfig(now) {
      level.gain.setTargetAtTime(audioConfig.sfx.level, now, audioConfig.volumeSmoothing)
    },
  }
}
