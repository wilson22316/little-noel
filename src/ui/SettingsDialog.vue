<script setup>
// 設定（spec 11）：外觀、風格、自動奔跑、畫質、白天／夜晚、傳送動畫、音樂和音效音量；改了立刻生效，存在 localStorage（settings store）
import { uiConfig } from '../config/ui.js'
import { useSettingsStore } from '../stores/settings.js'
import ModalDialog from './ModalDialog.vue'

const PERCENT = 100 // 音量存成 0～1，滑桿和顯示用 0～100%

defineProps({ open: { type: Boolean, required: true } })
const emit = defineEmits(['close'])
const settings = useSettingsStore()

const rows = [
  {
    key: 'outfit',
    label: '外觀',
    note: '換成聖誕老人：紅衣、白鬍子、紅帽',
    options: [
      { value: 'winter', label: '冬裝' },
      { value: 'santa', label: '聖誕老人' },
    ],
  },
  {
    key: 'style',
    label: '風格',
    note: '明亮玩具鎮：明亮、飽和的顏色・紙上雪光：細墨線和紙紋（中、高畫質）',
    options: [
      { value: 'toy', label: '明亮玩具鎮' },
      { value: 'paper', label: '紙上雪光' },
    ],
  },
  {
    key: 'autoRun',
    label: '自動奔跑',
    note: '朝同一個方向走一陣子就自動跑起來（鍵盤）',
    options: [
      { value: true, label: '開' },
      { value: false, label: '關' },
    ],
  },
  {
    key: 'quality',
    label: '畫質',
    note: '低：最順暢・中：加上風格後製・高：再加上陰影和反鋸齒',
    options: [
      { value: 'low', label: '低' },
      { value: 'medium', label: '中' },
      { value: 'high', label: '高' },
    ],
  },
  {
    key: 'timeOfDay',
    label: '時間',
    note: '',
    options: [
      { value: 'day', label: '白天' },
      { value: 'night', label: '夜晚' },
    ],
  },
  {
    key: 'teleportAnimation',
    label: '傳送動畫',
    note: '完整版：聖誕老人的雪橇送來禮物袋・短版：禮物袋直接掉下來・跳過：淡出淡入',
    options: [
      { value: 'full', label: '完整版' },
      { value: 'short', label: '短版' },
      { value: 'skip', label: '跳過' },
    ],
  },
]

const volumes = [
  { key: 'musicVolume', label: '音樂音量', note: '聖誕歌的音樂盒演奏；第一次點擊或觸控畫面後開始' },
  { key: 'sfxVolume', label: '音效音量', note: '風聲、爐火聲' },
]

const percentOf = (key) => Math.round(settings[key] * PERCENT)
</script>

<template>
  <ModalDialog :open="open" title="設定" @close="emit('close')">
    <div v-for="row in rows" :key="row.key" class="row">
      <div class="text">
        <h3>{{ row.label }}</h3>
        <p v-if="row.note">{{ row.note }}</p>
      </div>
      <div class="segmented" role="group" :aria-label="row.label">
        <button
          v-for="option in row.options"
          :key="String(option.value)"
          type="button"
          :aria-pressed="settings[row.key] === option.value"
          @click="settings[row.key] = option.value"
        >
          {{ option.label }}
        </button>
      </div>
    </div>
    <div v-for="volume in volumes" :key="volume.key" class="row">
      <div class="text">
        <h3>{{ volume.label }}</h3>
        <p>{{ volume.note }}</p>
      </div>
      <label class="volume">
        <input
          type="range"
          min="0"
          :max="PERCENT"
          :step="uiConfig.volumeStep"
          :value="percentOf(volume.key)"
          :aria-label="volume.label"
          @input="settings[volume.key] = $event.target.valueAsNumber / PERCENT"
        />
        <span>{{ percentOf(volume.key) }}%</span>
      </label>
    </div>
  </ModalDialog>
</template>

<style scoped>
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 0;
  border-top: 1px solid var(--ui-border);
}

.text h3 {
  margin: 0;
  font-size: 15px;
}

.text p {
  margin: 2px 0 0;
  color: var(--ui-dim);
  font-size: 12px;
}

.volume {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.volume input {
  width: 120px;
  accent-color: var(--ui-gold);
}

.volume span {
  width: 3em;
  text-align: right;
  font-size: 13px;
  font-variant-numeric: tabular-nums;
}
</style>
