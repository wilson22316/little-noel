<script setup>
// 設定（spec 11）：自動奔跑、畫質、白天／夜晚；改了立刻生效，存在 localStorage（settings store）
// 傳送動畫、音量之後的階段再加
import { useSettingsStore } from '../stores/settings.js'
import ModalDialog from './ModalDialog.vue'

defineProps({ open: { type: Boolean, required: true } })
const emit = defineEmits(['close'])
const settings = useSettingsStore()

const rows = [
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
    note: '低：最順暢・中：紙上風格・高：再加上陰影',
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
]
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
</style>
