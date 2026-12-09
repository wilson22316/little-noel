<script setup>
import { ref } from 'vue'
import ControlsHint from './ui/ControlsHint.vue'
import DeliveryHud from './ui/DeliveryHud.vue'
import FadeOverlay from './ui/FadeOverlay.vue'
import InteractButton from './ui/InteractButton.vue'
import Joystick from './ui/Joystick.vue'
import LetterDialog from './ui/LetterDialog.vue'
import MapDialog from './ui/MapDialog.vue'
import NoticeToast from './ui/NoticeToast.vue'
import SettingsDialog from './ui/SettingsDialog.vue'
import StartupError from './ui/StartupError.vue'
import TopBar from './ui/TopBar.vue'
import ViewToggle from './ui/ViewToggle.vue'

const panel = ref(null) // 打開的彈窗：'map'／'settings'／null
</script>

<template>
  <StartupError />
  <TopBar @open-settings="panel = 'settings'" />
  <ControlsHint />
  <DeliveryHud />
  <NoticeToast />
  <Joystick />
  <div class="corner bottom-right">
    <InteractButton />
    <button type="button" class="ui-button" @click="panel = 'map'">地圖</button>
    <ViewToggle />
  </div>
  <MapDialog :open="panel === 'map'" @close="panel = null" />
  <SettingsDialog :open="panel === 'settings'" @close="panel = null" />
  <LetterDialog />
  <FadeOverlay />
</template>

<style scoped>
/* 右下角：互動按鈕（上車、下車…）、地圖按鈕、視角切換 */
.corner {
  position: fixed;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: var(--ui-gap);
}

.bottom-right {
  right: calc(env(safe-area-inset-right) + var(--ui-edge));
  bottom: calc(env(safe-area-inset-bottom) + var(--ui-edge));
}
</style>
