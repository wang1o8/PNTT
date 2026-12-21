<script setup lang="ts">
defineProps<{
  message: string
}>()

defineEmits<{
  reload: []
}>()
</script>

<template>
  <div class="veil conflictVeil">
    <section class="panel conflictPanel">
      <div class="kicker">!　BẢO VỆ BẢN LƯU　!</div>
      <h2>Phiên chơi đã thay đổi</h2>
      <p>{{ message }}</p>
      <p><small>Bản lưu mới nhất trên máy được giữ nguyên, tab này đã tạm khóa ghi.</small></p>
      <button class="gold" @click="$emit('reload')">Mở lại an toàn</button>
    </section>
  </div>
</template>
