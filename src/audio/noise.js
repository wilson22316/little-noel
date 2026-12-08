// 雜訊音源：風聲、爐火、雪橇鈴共用
const BROWN_LEAK = 0.02 // 棕色雜訊：每個取樣加進多少新的白雜訊（越小越低沉）
const BROWN_GAIN = 3.5 // 棕色雜訊放大，讓音量和白雜訊差不多

/**
 * 單聲道雜訊；kind：'white'（沙沙聲）或 'brown'（低沉的轟轟聲）
 * 頭尾接得起來，可以循環播放不會有喀一聲
 */
export function createNoiseBuffer(context, seconds, kind) {
  const length = Math.floor(seconds * context.sampleRate)
  const buffer = context.createBuffer(1, length, context.sampleRate)
  const data = buffer.getChannelData(0)
  let last = 0
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1
    if (kind === 'brown') {
      last = (last + BROWN_LEAK * white) / (1 + BROWN_LEAK)
      data[i] = last * BROWN_GAIN
    } else {
      data[i] = white
    }
  }
  // 減掉一條斜線，讓最後一個取樣等於第一個（循環時才不會跳一下）
  const drift = data[length - 1] - data[0]
  for (let i = 0; i < length; i++) data[i] -= (drift * i) / (length - 1)
  return buffer
}
