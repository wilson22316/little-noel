// 是否為觸控裝置（手機、平板）：決定要不要顯示搖桿、提示文字用哪一種
import { onBeforeUnmount, ref } from 'vue'

const QUERY = '(pointer: coarse)'

export function useTouchDevice() {
  const media = window.matchMedia(QUERY)
  const isTouch = ref(media.matches)
  const onChange = (event) => (isTouch.value = event.matches)
  media.addEventListener('change', onChange)
  onBeforeUnmount(() => media.removeEventListener('change', onChange))
  return isTouch
}
