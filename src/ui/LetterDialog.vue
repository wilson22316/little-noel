<script setup>
// 寫信給聖誕老人（spec 16）：走到郵局的寫信桌按「寫信給聖誕老人」打開（world 設定 stores.activities.letterOpen）
// 信的內容只在這個元件的記憶體裡：「寫好了」就清掉，不存進 localStorage，也不會送到任何伺服器或外部服務
// （沒有表單送出、沒有網路請求；也關掉瀏覽器的拼字檢查，有些瀏覽器的進階拼字檢查會把文字送到雲端）
// 關掉彈窗沒寫完的話先留著，重新整理就不見
import { computed, ref } from 'vue'
import { uiConfig } from '../config/ui.js'
import { useActivitiesStore } from '../stores/activities.js'
import ModalDialog from './ModalDialog.vue'

const activities = useActivitiesStore()
const text = ref('')
const ready = computed(() => text.value.trim().length > 0)

function finish() {
  if (!ready.value) return
  text.value = '' // 信交出去了：內容清掉
  activities.finishLetter() // 手上拿著信，去郵筒投信
}
</script>

<template>
  <ModalDialog :open="activities.letterOpen" title="寫信給聖誕老人" @close="activities.closeLetter()">
    <p class="note">信只留在這個畫面上：寫好之後內容就清掉，不會存下來，也不會傳到任何地方。</p>
    <textarea
      v-model="text"
      class="paper"
      rows="7"
      :maxlength="uiConfig.letter.maxLength"
      :placeholder="uiConfig.letter.placeholder"
      aria-label="信的內容"
      autofocus
      spellcheck="false"
      autocomplete="off"
      autocorrect="off"
      autocapitalize="off"
    />
    <div class="actions">
      <span class="count">{{ text.length }}／{{ uiConfig.letter.maxLength }}</span>
      <button type="button" class="ui-button done" :disabled="!ready" @click="finish">寫好了，拿去投信</button>
    </div>
  </ModalDialog>
</template>

<style scoped>
.note {
  margin: 0 0 10px;
  color: var(--ui-dim);
  font-size: 12px;
}

/* 信紙：米白色、深色字 */
.paper {
  box-sizing: border-box;
  display: block;
  width: 100%;
  min-height: 160px;
  padding: 12px 14px;
  border: none;
  border-radius: 12px;
  background: #fbf7f0;
  color: #2b2036;
  font-family: inherit;
  font-size: 16px; /* 手機上 16px 以上才不會自動放大畫面 */
  line-height: 1.6;
  resize: vertical;
}

.paper:focus-visible {
  outline: 2px solid var(--ui-gold);
  outline-offset: 2px;
}

.actions {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 12px;
}

.count {
  color: var(--ui-dim);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.done {
  background: var(--ui-gold);
  color: var(--ui-gold-ink);
  font-weight: 700;
  border: none;
}

.done:disabled {
  opacity: 0.45;
  cursor: default;
}
</style>
