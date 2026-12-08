<script setup>
// 3D 畫面無法啟動時顯示原因，不然使用者只會看到一片空白
import { useWorldStore } from '../stores/world.js'

const world = useWorldStore()
</script>

<template>
  <p v-if="world.failed" class="startup-error">無法啟動 3D 畫面，這個瀏覽器或裝置可能不支援 WebGL 2。</p>
</template>

<style scoped>
.startup-error {
  margin: 0;
  padding: 1em;
  text-align: center;
}
</style>
