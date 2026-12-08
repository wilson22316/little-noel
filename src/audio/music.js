// 背景音樂（spec 10）：把 src/data/songs.js 的樂譜編成音符，一首接一首輪流演奏
// 用「提前排程」：每次 update() 只排接下來 lookahead 秒內的音符，時間用 AudioContext 的時鐘（暫停時一起停）
// 旋律是音樂盒（正弦波＋泛音），和弦和低音用三角波，Jingle Bells 加雪橇鈴；最後經過殘響
import { audioConfig } from '../config/audio.js'
import { songs } from '../data/songs.js'
import { createNoiseBuffer } from './noise.js'

const SECONDS_PER_MINUTE = 60
const A4_MIDI = 69
const A4_FREQUENCY = 440
const SEMITONES = 12
const SILENT = 0.0001 // 指數漸弱的終點（不能是 0）
const EPSILON = 1e-6
const STEREO = 2
const BELL_NOISE_SECONDS = 1 // 雪橇鈴用的雜訊長度（每次從隨機的位置開始播）
const NOTE_PATTERN = /^([A-G])([#b]?)(-?\d)$/
const CHORD_PATTERN = /^([A-G][#b]?)(maj7|m7|m|7)?$/
const NOTE_STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const ACCIDENTALS = { '': 0, '#': 1, b: -1 }
const CHORD_INTERVALS = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11] }
const CHORD_LOW = 55 // 和弦音放在 G3 以上的一個八度裡
const BASS_LOW = 36 // 低音放在 C2 以上的一個八度裡

/**
 * @param {BaseAudioContext} context
 * @param {AudioNode} output 音樂的音量（設定頁的音樂音量）
 */
export function createMusic(context, output) {
  const m = audioConfig.music
  const compiled = songs.map(compile)

  // 乾聲＋殘響
  const dry = context.createGain()
  const reverb = context.createConvolver()
  reverb.buffer = createImpulse(context)
  const wet = context.createGain()
  wet.gain.value = m.reverb.wet
  dry.connect(output)
  dry.connect(reverb)
  reverb.connect(wet)
  wet.connect(output)
  const bellNoise = createNoiseBuffer(context, BELL_NOISE_SECONDS, 'white')

  let index = Math.floor(Math.random() * compiled.length) // 從隨機一首開始，之後照順序輪流
  let song = null
  let songStart = 0
  let cursor = 0
  let nextStart = context.currentTime + m.startDelay

  /** 排好 now～now + lookahead 之間的音符 */
  function update(now, lookahead) {
    if (!song) {
      if (nextStart > now + lookahead) return
      song = compiled[index]
      songStart = nextStart
      cursor = 0
    }
    while (cursor < song.events.length && songStart + song.events[cursor].time < now + lookahead) {
      const event = song.events[cursor++]
      const time = songStart + event.time
      if (time >= now) play(event, time) // 落後太多（例如畫面卡住）的音符直接略過，不要一次全部響
    }
    if (cursor >= song.events.length) {
      nextStart = songStart + song.duration + m.gapBetweenSongs
      index = (index + 1) % compiled.length
      song = null
    }
  }

  function play(event, time) {
    if (event.type === 'melody') {
      const p = m.melody
      const frequency = midiToFrequency(event.midi)
      strike('sine', frequency, time, p.attack, p.decay, p.level)
      strike('sine', frequency * p.overtoneRatio, time, p.attack, p.overtoneDecay, p.level * p.overtone)
    } else if (event.type === 'chord') {
      for (const midi of event.midis) hold(midi, time, event.duration)
    } else if (event.type === 'bass') {
      strike('triangle', midiToFrequency(event.midi), time, m.bass.attack, m.bass.decay, m.bass.level)
    } else {
      bell(time)
    }
  }

  // 敲擊型的聲音：attack 秒內升到 level，之後指數漸弱，decay 秒後停
  function strike(type, frequency, time, attack, decay, level) {
    const oscillator = context.createOscillator()
    oscillator.type = type
    oscillator.frequency.value = frequency
    const gain = context.createGain()
    gain.gain.setValueAtTime(0, time)
    gain.gain.linearRampToValueAtTime(level, time + attack)
    gain.gain.exponentialRampToValueAtTime(SILENT, time + attack + decay)
    oscillator.connect(gain).connect(dry)
    oscillator.start(time)
    oscillator.stop(time + attack + decay)
  }

  // 持續的和弦音：淡入、維持 duration 秒、淡出
  function hold(midi, time, duration) {
    const c = m.chords
    const oscillator = context.createOscillator()
    oscillator.type = 'triangle'
    oscillator.frequency.value = midiToFrequency(midi)
    const gain = context.createGain()
    gain.gain.setValueAtTime(0, time)
    gain.gain.linearRampToValueAtTime(c.level, time + c.attack)
    gain.gain.setValueAtTime(c.level, time + duration)
    gain.gain.linearRampToValueAtTime(0, time + duration + c.release)
    oscillator.connect(gain).connect(dry)
    oscillator.start(time)
    oscillator.stop(time + duration + c.release)
  }

  // 雪橇鈴：一小段帶通的雜訊
  function bell(time) {
    const b = m.bells
    const source = context.createBufferSource()
    source.buffer = bellNoise
    const filter = context.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = b.frequency
    filter.Q.value = b.q
    const gain = context.createGain()
    gain.gain.setValueAtTime(b.level, time)
    gain.gain.exponentialRampToValueAtTime(SILENT, time + b.decay)
    source.connect(filter).connect(gain).connect(dry)
    source.start(time, Math.random() * (BELL_NOISE_SECONDS - b.decay))
    source.stop(time + b.decay)
  }

  /** 開發面板改了 audioConfig：殘響的音量（旋律、和弦、低音、鈴聲的參數本來就是每個音符即時讀） */
  function applyConfig(now) {
    wet.gain.setTargetAtTime(m.reverb.wet, now, audioConfig.volumeSmoothing)
  }

  return { update, applyConfig }
}

// 樂譜 → 依時間排好的音符 { type, time, duration, midi | midis }（秒），和整首的長度
function compile(song) {
  const beat = SECONDS_PER_MINUTE / song.bpm
  const melodyBars = song.melody.split('|').map((bar) => bar.trim())
  const chordBars = song.chords.split('|').map((bar) => bar.trim())
  if (melodyBars.length !== chordBars.length) {
    console.error(`樂譜「${song.title}」的旋律有 ${melodyBars.length} 小節、和弦有 ${chordBars.length} 小節`)
  }
  const events = []
  let barStart = 0 // 拍
  for (let round = 0; round < (song.repeat ?? 1); round++) {
    melodyBars.forEach((bar, b) => {
      let beats = 0
      for (const token of bar.split(/\s+/)) {
        const [name, length] = token.split(':')
        if (name !== 'r') {
          events.push({ type: 'melody', time: (barStart + beats) * beat, duration: Number(length) * beat, midi: noteToMidi(name) })
        }
        beats += Number(length)
      }
      if (Math.abs(beats - song.beatsPerBar) > EPSILON) {
        console.error(`樂譜「${song.title}」第 ${b + 1} 小節是 ${beats} 拍，應該是 ${song.beatsPerBar} 拍`)
      }
      const symbols = (chordBars[b] ?? '-').split(/\s+/)
      const length = song.beatsPerBar / symbols.length
      symbols.forEach((symbol, i) => {
        if (symbol === '-') return
        const chord = parseChord(symbol, song.title)
        const time = (barStart + i * length) * beat
        events.push({ type: 'chord', time, duration: length * beat, midis: chord.tones })
        events.push({ type: 'bass', time, duration: length * beat, midi: chord.bass })
      })
      if (song.bells) {
        for (let i = 0; i < song.beatsPerBar; i++) events.push({ type: 'bell', time: (barStart + i) * beat })
      }
      barStart += song.beatsPerBar
    })
  }
  events.sort((a, b) => a.time - b.time)
  return { events, duration: barStart * beat }
}

// 「C#5」→ MIDI 編號（C4 = 60）
function noteToMidi(name) {
  const match = NOTE_PATTERN.exec(name)
  if (!match) throw new Error(`看不懂的音符：${name}`)
  const [, step, accidental, octave] = match
  return (Number(octave) + 1) * SEMITONES + NOTE_STEPS[step] + ACCIDENTALS[accidental]
}

// 「G7」→ 和弦音（G3～F#4 之間）和低音（C2～B2 之間）
function parseChord(symbol, title) {
  const match = CHORD_PATTERN.exec(symbol)
  if (!match) throw new Error(`樂譜「${title}」看不懂的和弦：${symbol}`)
  const [, root, quality = ''] = match
  const pitch = NOTE_STEPS[root[0]] + ACCIDENTALS[root.slice(1)]
  const lowest = (low, pitchClass) => low + ((((pitchClass - low) % SEMITONES) + SEMITONES) % SEMITONES)
  return {
    tones: CHORD_INTERVALS[quality].map((interval) => lowest(CHORD_LOW, pitch + interval)),
    bass: lowest(BASS_LOW, pitch),
  }
}

function midiToFrequency(midi) {
  return A4_FREQUENCY * 2 ** ((midi - A4_MIDI) / SEMITONES)
}

// 殘響的衝擊響應：雙聲道雜訊，越後面越小
function createImpulse(context) {
  const r = audioConfig.music.reverb
  const length = Math.floor(r.seconds * context.sampleRate)
  const buffer = context.createBuffer(STEREO, length, context.sampleRate)
  for (let channel = 0; channel < STEREO; channel++) {
    const data = buffer.getChannelData(channel)
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** r.decay
  }
  return buffer
}
