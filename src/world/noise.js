// 雜訊與亂數：地形起伏、樹林分布用（固定種子，每次產生的島都一樣）

// 雜湊用的常數：演算法的固定值，不是可調參數
const HASH_X = 127.1
const HASH_Z = 311.7
const HASH_SCALE = 43758.5453
const OCTAVE_FREQUENCY = 2.03 // 每一層雜訊的頻率倍數（略偏離 2 避免規律感）
const OCTAVE_GAIN = 0.5 // 每一層雜訊的強度倍數

function hash(x, z) {
  const s = Math.sin(x * HASH_X + z * HASH_Z) * HASH_SCALE
  return s - Math.floor(s)
}

function smoothCurve(t) {
  return t * t * (3 - 2 * t)
}

/** 平滑的數值雜訊，回傳 0～1 */
export function valueNoise(x, z) {
  const xi = Math.floor(x)
  const zi = Math.floor(z)
  const u = smoothCurve(x - xi)
  const v = smoothCurve(z - zi)
  const a = hash(xi, zi)
  const b = hash(xi + 1, zi)
  const c = hash(xi, zi + 1)
  const d = hash(xi + 1, zi + 1)
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}

/** 多層疊加的雜訊（起伏更自然），回傳約 0～1 */
export function fbm(x, z, octaves) {
  let sum = 0
  let amplitude = OCTAVE_GAIN
  let total = 0
  for (let i = 0; i < octaves; i++) {
    sum += amplitude * valueNoise(x, z)
    total += amplitude
    x *= OCTAVE_FREQUENCY
    z *= OCTAVE_FREQUENCY
    amplitude *= OCTAVE_GAIN
  }
  return sum / total
}

/** 固定種子的亂數產生器（mulberry32），回傳 0～1 的函式 */
export function createRandom(seed) {
  let state = seed >>> 0
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** 0～1 之間的平滑過渡（同 GLSL 的 smoothstep） */
export function smoothstep(edge0, edge1, x) {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)))
  return smoothCurve(t)
}
